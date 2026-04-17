import { z } from 'zod'

export const createAlbumSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  subtitle: z.string().optional(),
  location: z.string().min(1, 'Location is required'),
  description: z.string().optional(),
  coverImage: z.string().url('Invalid cover image URL').optional(),
  date: z.coerce.date(),
  published: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
})

export type CreateAlbumInput = z.infer<typeof createAlbumSchema>

export const updateAlbumSchema = createAlbumSchema.partial()

export type UpdateAlbumInput = z.infer<typeof updateAlbumSchema>

export const updatePhotoSchema = z.object({
  title: z.string().optional(),
  caption: z.string().optional(),
})

export type UpdatePhotoInput = z.infer<typeof updatePhotoSchema>

export const reorderPhotosSchema = z.object({
  photos: z.array(
    z.object({
      id: z.string(),
      sortOrder: z.number().int().min(0),
    })
  ),
})

export type ReorderPhotosInput = z.infer<typeof reorderPhotosSchema>

export const setCoverSchema = z.object({
  photoUrl: z.string().url(),
})

export type SetCoverInput = z.infer<typeof setCoverSchema>
