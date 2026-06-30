import { CommentStatus } from '@prisma/client'
import prisma from '../lib/prisma'
import { NotFoundError, getErrorCode } from '../utils/errors'

const authorSelect = { select: { id: true, name: true, email: true, avatar: true } }
const articleSelect = { select: { id: true, title: true, category: true } }

export class AdminService {
  /**
   * 全站评论列表，分页。
   * - 不带 status：顶层线程（含直接回复），用于总览
   * - 带 status：按状态平铺所有评论（任意层级），用于审核
   */
  async getAllComments(page: number, limit: number, status?: CommentStatus) {
    const safeLimit = Math.min(Math.max(limit, 1), 100)
    const safePage = Math.max(page, 1)
    const skip = (safePage - 1) * safeLimit

    if (status) {
      const where = { status, deletedAt: null }
      const [comments, total] = await Promise.all([
        prisma.comment.findMany({
          skip,
          take: safeLimit,
          orderBy: { createdAt: 'desc' },
          where,
          include: { author: authorSelect, article: articleSelect },
        }),
        prisma.comment.count({ where }),
      ])
      return { comments, total, page: safePage, limit: safeLimit }
    }

    const where = { parentId: null, deletedAt: null }
    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
        where,
        include: {
          author: authorSelect,
          article: articleSelect,
          replies: {
            where: { deletedAt: null },
            include: { author: { select: { id: true, name: true, avatar: true } } },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      prisma.comment.count({ where }),
    ])

    return { comments, total, page: safePage, limit: safeLimit }
  }

  async setCommentStatus(id: string, status: CommentStatus) {
    try {
      return await prisma.comment.update({
        where: { id },
        data: { status },
        include: { author: authorSelect, article: articleSelect },
      })
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Comment')
      throw error
    }
  }

  /** 软删除：保留记录维持回复链 */
  async deleteComment(id: string) {
    try {
      await prisma.comment.update({ where: { id }, data: { deletedAt: new Date() } })
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Comment')
      throw error
    }
  }

  async getStats() {
    const [articleCount, thoughtCount, albumCount] = await Promise.all([
      prisma.article.count(),
      prisma.thought.count(),
      prisma.album.count(),
    ])

    return { articleCount, thoughtCount, albumCount }
  }
}

export const adminService = new AdminService()
