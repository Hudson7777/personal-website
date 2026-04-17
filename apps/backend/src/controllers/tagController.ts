import { Request, Response, NextFunction } from 'express'
import { tagService } from '../services/tagService'
import { createTagSchema, updateTagSchema } from '../schemas/tagSchema'
import { sendSuccess } from '../utils/response'
import { AuthRequest } from '../middleware/auth'

export class TagController {
  async getAllTags(req: Request, res: Response, next: NextFunction) {
    try {
      const tags = await tagService.getAllTags()
      sendSuccess(res, tags, 'Tags retrieved successfully')
    } catch (error) { next(error) }
  }

  async createTag(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = createTagSchema.parse(req.body)
      const tag = await tagService.createTag(data)
      sendSuccess(res, tag, 'Tag created successfully', 201)
    } catch (error) { next(error) }
  }

  async updateTag(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = updateTagSchema.parse(req.body)
      const tag = await tagService.updateTag(req.params.id, data)
      sendSuccess(res, tag, 'Tag updated successfully')
    } catch (error) { next(error) }
  }

  async deleteTag(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await tagService.deleteTag(req.params.id)
      sendSuccess(res, null, 'Tag deleted successfully')
    } catch (error) { next(error) }
  }
}

export const tagController = new TagController()
