import { z } from 'zod'

export const ArticleCategory = z.enum(['ai', 'history', 'investment'])
export type ArticleCategory = z.infer<typeof ArticleCategory>

export const createArticleSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title must be less than 200 characters'),
  content: z.string().min(1, 'Content is required'),
  category: ArticleCategory,
  excerpt: z.string().optional().nullable(),
  coverImage: z
    .string()
    .url('Invalid cover image URL')
    .or(z.string().startsWith('/uploads/', 'Cover image must be a URL, /uploads/ or /covers/ path'))
    .or(z.string().startsWith('/covers/', 'Cover image must be a URL, /uploads/ or /covers/ path'))
    .optional()
    .nullable(),
  tagIds: z.array(z.string()).optional().default([]),
  published: z.boolean().optional().default(false),
})

export type CreateArticleInput = z.infer<typeof createArticleSchema>

export const updateArticleSchema = createArticleSchema.partial()

export type UpdateArticleInput = z.infer<typeof updateArticleSchema>

export const queryArticlesSchema = z.object({
  page: z.coerce.number().int().positive().max(10000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  category: ArticleCategory.optional(),
  published: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
  search: z.string().optional(),
  sort: z.enum(['latest', 'oldest', 'popular']).optional().default('latest'),
})

export type QueryArticlesInput = z.infer<typeof queryArticlesSchema>
