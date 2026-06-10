import { Response, NextFunction } from 'express'
import { adminService } from '../services/adminService'
import { sendSuccess, sendPaginated } from '../utils/response'
import { AuthRequest } from '../middleware/auth'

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

      const { comments, total } = await adminService.getAllComments(page, limit)

      sendPaginated(res, comments, total, page, limit, 'Comments retrieved successfully')
    } catch (error) {
      next(error)
    }
  }

  /**
   * DELETE /api/admin/comments/:id
   * Admin can delete any comment (and its replies via cascade)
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
