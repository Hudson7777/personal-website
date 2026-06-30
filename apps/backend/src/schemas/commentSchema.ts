import { z } from 'zod'
import { CommentStatus } from '@prisma/client'

export const updateCommentStatusSchema = z.object({
  status: z.nativeEnum(CommentStatus),
})

export type UpdateCommentStatusInput = z.infer<typeof updateCommentStatusSchema>

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, 'Comment content is required').max(5000, 'Comment is too long'),
  parentId: z.string().cuid().optional(),
})

export const updateCommentSchema = z.object({
  content: z.string().min(1, 'Comment content is required').max(5000, 'Comment is too long'),
})

export type CreateCommentInput = z.infer<typeof createCommentSchema>
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>
