import prisma from '../lib/prisma'

export class AdminService {
  /**
   * 全站评论列表（仅顶层，含直接回复），分页
   */
  async getAllComments(page: number, limit: number) {
    const skip = (page - 1) * limit

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        where: { parentId: null, deletedAt: null },
        include: {
          author: { select: { id: true, name: true, email: true, avatar: true } },
          article: { select: { id: true, title: true, category: true } },
          replies: {
            where: { deletedAt: null },
            include: {
              author: { select: { id: true, name: true, avatar: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      prisma.comment.count({ where: { parentId: null, deletedAt: null } }),
    ])

    return { comments, total }
  }

  async deleteComment(id: string) {
    await prisma.comment.delete({ where: { id } })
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
