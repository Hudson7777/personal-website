import { z } from 'zod'

export const createThoughtSchema = z.object({
  content: z.string().min(1, 'Content is required'),
  title: z.string().optional().nullable(),
  excerpt: z.string().optional().nullable(),
  tagIds: z.array(z.string()).optional().default([]),
  published: z.boolean().optional().default(false),
})

export type CreateThoughtInput = z.infer<typeof createThoughtSchema>
export const updateThoughtSchema = createThoughtSchema.partial()
export type UpdateThoughtInput = z.infer<typeof updateThoughtSchema>

export const queryThoughtsSchema = z.object({
  page: z.coerce.number().int().positive().max(10000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  tagSlug: z.string().optional(),
  published: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
})
export type QueryThoughtsInput = z.infer<typeof queryThoughtsSchema>
