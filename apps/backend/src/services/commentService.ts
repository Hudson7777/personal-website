import prisma from '../lib/prisma'
import { Comment, Prisma } from '@prisma/client'
import { visibilityWhere, Scope } from '../lib/visibility'
import { NotFoundError, ForbiddenError, ValidationError } from '../utils/errors'
import { isLikelySpam } from '../lib/antispam'



export interface CommentWithAuthor extends Comment {
  author: {
    id: string
    name: string
    avatar: string | null
  }
  replies?: CommentWithAuthor[]
}

export interface CommentTree extends CommentWithAuthor {
  replies: CommentTree[]
  deleted?: boolean
}

class CommentService {
  /**
   * 获取文章的所有评论（树形结构）
   */
  async getCommentsByArticleId(articleId: string, scope: Scope = 'public'): Promise<CommentTree[]> {
    const article = await prisma.article.findFirst({
      where: { id: articleId, ...visibilityWhere(scope) },
    })
    if (!article) {
      throw new NotFoundError('Article')
    }

    // 公开 scope 仅返回 VISIBLE 评论；admin scope 返回全部状态（含 PENDING/HIDDEN/SPAM）
    const where: Prisma.CommentWhereInput = { articleId }
    if (scope === 'public') where.status = 'VISIBLE'

    const comments = await prisma.comment.findMany({
      where,
      include: {
        author: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    // Group by parentId, then build the tree recursively so replies
    // at any depth are included
    const byParent = new Map<string | null, CommentWithAuthor[]>()
    for (const comment of comments) {
      const group = byParent.get(comment.parentId)
      if (group) {
        group.push(comment)
      } else {
        byParent.set(comment.parentId, [comment])
      }
    }

    // Soft-deleted comments: keep as a placeholder when they still have
    // visible replies, drop them entirely when the whole subtree is gone
    const buildTree = (comment: CommentWithAuthor): CommentTree | null => {
      const replies = (byParent.get(comment.id) || [])
        .map(buildTree)
        .filter((reply): reply is CommentTree => reply !== null)

      if (comment.deletedAt) {
        if (replies.length === 0) return null
        return {
          ...comment,
          content: '',
          author: { id: '', name: '', avatar: null },
          deleted: true,
          replies,
        }
      }

      return { ...comment, replies }
    }

    return (byParent.get(null) || [])
      .map(buildTree)
      .filter((comment): comment is CommentTree => comment !== null)
  }

  /**
   * 创建评论
   */
  async createComment(
    articleId: string,
    authorId: string,
    content: string,
    parentId?: string
  ): Promise<CommentWithAuthor> {
    // 只能给已发布文章评论：草稿不可评论，且不泄露草稿存在
    const article = await prisma.article.findUnique({
      where: { id: articleId },
    })

    if (!article || !article.published) {
      throw new NotFoundError('Article')
    }

    // If parentId is provided, verify parent comment exists
    if (parentId) {
      const parentComment = await prisma.comment.findUnique({
        where: { id: parentId },
      })

      if (!parentComment || parentComment.deletedAt) {
        throw new NotFoundError('Comment')
      }

      // Ensure parent comment belongs to the same article
      if (parentComment.articleId !== articleId) {
        throw new ValidationError('Parent comment does not belong to this article')
      }

      // 只能回复公开可见的评论：父评论待审/隐藏/垃圾时，回复会成为树上的孤儿节点（发了但永远不显示）
      if (parentComment.status !== 'VISIBLE') {
        throw new ValidationError('Cannot reply to a comment that is not visible')
      }
    }

    // 启发式命中的评论进 PENDING 待审，不直接公开
    const status = isLikelySpam(content) ? 'PENDING' : 'VISIBLE'

    const comment = await prisma.comment.create({
      data: {
        content,
        status,
        articleId,
        authorId,
        parentId: parentId || null,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })

    return comment as CommentWithAuthor
  }

  /**
   * 更新评论
   */
  async updateComment(commentId: string, content: string, userId: string, isAdmin = false): Promise<CommentWithAuthor> {
    // Verify comment exists and user is the author (or admin)
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
    })

    if (!comment || comment.deletedAt) {
      throw new NotFoundError('Comment')
    }

    if (comment.authorId !== userId && !isAdmin) {
      throw new ForbiddenError('You can only edit your own comments')
    }

    // 编辑内容同样过反垃圾：非 admin 命中则退回待审，防止「先发正常评论再改成垃圾」绕过
    const flaggedAsSpam = !isAdmin && isLikelySpam(content)

    const updatedComment = await prisma.comment.update({
      where: { id: commentId },
      data: flaggedAsSpam ? { content, status: 'PENDING' } : { content },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })

    return updatedComment as CommentWithAuthor
  }

  /**
   * 删除评论
   */
  async deleteComment(commentId: string, userId: string, isAdmin: boolean): Promise<void> {
    // Verify comment exists
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
    })

    if (!comment || comment.deletedAt) {
      throw new NotFoundError('Comment')
    }

    // Check if user is author or admin
    if (comment.authorId !== userId && !isAdmin) {
      throw new ForbiddenError('You can only delete your own comments')
    }

    // Soft delete — replies stay visible under a "deleted" placeholder
    await prisma.comment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * 获取单个评论
   */
  async getCommentById(commentId: string): Promise<CommentWithAuthor | null> {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })

    return comment as CommentWithAuthor | null
  }
}

export const commentService = new CommentService()
