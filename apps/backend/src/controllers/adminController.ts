import { Response, NextFunction } from 'express'
import { adminService } from '../services/adminService'
import { sendSuccess, sendPaginated } from '../utils/response'
import { AuthRequest } from '../middleware/auth'
import { updateCommentStatusSchema } from '../schemas/commentSchema'
import { CommentStatus } from '@prisma/client'

/**
 * Admin Controller — admin-only operations
 */
export class AdminController {
  /**
   * GET /api/admin/comments
   * Returns all comments across all articles (paginated)
   */
  async getAllComments(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const page  = parseInt(req.query.page  as string) || 1
      const limit = parseInt(req.query.limit as string) || 20

      // 可选 status 过滤（无效值忽略，回退到总览）
      const rawStatus = req.query.status as string | undefined
      const status = rawStatus && rawStatus in CommentStatus ? (rawStatus as CommentStatus) : undefined

      const result = await adminService.getAllComments(page, limit, status)

      sendPaginated(res, result.comments, result.total, result.page, result.limit, 'Comments retrieved successfully')
    } catch (error) {
      next(error)
    }
  }

  /**
   * PATCH /api/admin/comments/:id
   * 修改评论审核状态（VISIBLE/PENDING/HIDDEN/SPAM）
   */
  async updateCommentStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params
      const { status } = updateCommentStatusSchema.parse(req.body)
      const comment = await adminService.setCommentStatus(id, status)
      sendSuccess(res, comment, 'Comment status updated')
    } catch (error) {
      next(error)
    }
  }

  /**
   * DELETE /api/admin/comments/:id
   * Admin soft-deletes any comment (replies stay under a placeholder)
   */
  async deleteComment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params
      await adminService.deleteComment(id)
      sendSuccess(res, null, 'Comment deleted successfully')
    } catch (error) {
      next(error)
    }
  }

  /**
   * GET /api/admin/stats
   * Dashboard stats: articles, comments, categories
   */
  async getStats(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const stats = await adminService.getStats()

      sendSuccess(res, stats, 'Stats retrieved')
    } catch (error) {
      next(error)
    }
  }
}

export const adminController = new AdminController()
