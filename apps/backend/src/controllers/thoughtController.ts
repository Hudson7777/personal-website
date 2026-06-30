import { Response, NextFunction } from 'express'
import { thoughtService } from '../services/thoughtService'
import { createThoughtSchema, updateThoughtSchema, queryThoughtsSchema } from '../schemas/thoughtSchema'
import { sendSuccess, sendPaginated } from '../utils/response'
import { AuthRequest } from '../middleware/auth'
import { isAdminEmail } from '../utils/adminEmails'
import { Scope } from '../lib/visibility'

export class ThoughtController {
  async getThoughts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const query = queryThoughtsSchema.parse(req.query)
      const scope: Scope = req.user && isAdminEmail(req.user.email) ? 'admin' : 'public'
      const { thoughts, total, page, limit } = await thoughtService.getThoughts(query, scope)
      sendPaginated(res, thoughts, total, page, limit, 'Thoughts retrieved successfully')
    } catch (error) { next(error) }
  }

  async getThoughtById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const scope: Scope = req.user && isAdminEmail(req.user.email) ? 'admin' : 'public'
      const thought = await thoughtService.getThoughtById(req.params.id, scope)
      sendSuccess(res, thought, 'Thought retrieved successfully')
    } catch (error) { next(error) }
  }

  async createThought(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = createThoughtSchema.parse(req.body)
      const thought = await thoughtService.createThought(data, req.user!.id)
      sendSuccess(res, thought, 'Thought created successfully', 201)
    } catch (error) { next(error) }
  }

  async updateThought(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = updateThoughtSchema.parse(req.body)
      const thought = await thoughtService.updateThought(req.params.id, data)
      sendSuccess(res, thought, 'Thought updated successfully')
    } catch (error) { next(error) }
  }

  async deleteThought(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await thoughtService.deleteThought(req.params.id)
      sendSuccess(res, null, 'Thought deleted successfully')
    } catch (error) { next(error) }
  }
}

export const thoughtController = new ThoughtController()
