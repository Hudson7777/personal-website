import prisma from '../lib/prisma'
import { CreateAlbumInput, UpdateAlbumInput, UpdatePhotoInput } from '../schemas/albumSchema'
import { NotFoundError, ValidationError } from '../utils/errors'
import { deleteUploadedFile } from '../middleware/upload'

export class AlbumService {
  async getPublishedAlbums() {
    const albums = await prisma.album.findMany({
      where: { published: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: { photos: true },
        },
        photos: {
          orderBy: { sortOrder: 'asc' },
          take: 6,
          select: {
            id: true,
            url: true,
            width: true,
            height: true,
          },
        },
      },
    })

    return albums.map((album) => ({
      ...album,
      photoCount: album._count.photos,
      previewPhotos: album.photos,
      _count: undefined,
      photos: undefined,
    }))
  }

  async getAlbumById(id: string, includeUnpublished = false) {
    const album = await prisma.album.findUnique({
      where: { id },
      include: {
        photos: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    if (!album) {
      throw new NotFoundError('Album')
    }

    if (!includeUnpublished && !album.published) {
      throw new NotFoundError('Album')
    }

    return album
  }

  async createAlbum(data: CreateAlbumInput) {
    const album = await prisma.album.create({
      data,
      include: {
        photos: true,
      },
    })

    return album
  }

  async updateAlbum(id: string, data: UpdateAlbumInput) {
    try {
      return await prisma.album.update({
        where: { id },
        data,
        include: { photos: true },
      })
    } catch (error: any) {
      if (error?.code === 'P2025') throw new NotFoundError('Album')
      throw error
    }
  }

  async deleteAlbum(id: string) {
    const album = await prisma.album.findUnique({
      where: { id },
      include: { photos: { select: { url: true } } },
    })

    if (!album) throw new NotFoundError('Album')

    // Delete DB record first (cascade deletes photos)
    await prisma.album.delete({ where: { id } })

    // Then clean up files (best effort — log failures but don't throw)
    for (const photo of album.photos) {
      const filename = photo.url.split('/').pop() || ''
      if (filename) {
        const deleted = deleteUploadedFile(filename)
        if (!deleted) console.warn(`[albumService] Failed to delete file: ${filename}`)
      }
    }
  }

  async addPhotos(
    albumId: string,
    files: Express.Multer.File[],
    imageSizes: Array<{ width: number; height: number }>
  ) {
    const album = await prisma.album.findUnique({ where: { id: albumId } })
    if (!album) {
      throw new NotFoundError('Album')
    }

    const photos = await Promise.all(
      files.map((file, i) =>
        prisma.photo.create({
          data: {
            albumId,
            url: `/uploads/${file.filename}`,
            width: imageSizes[i]?.width ?? null,
            height: imageSizes[i]?.height ?? null,
          },
        })
      )
    )

    return photos
  }

  async updatePhoto(albumId: string, photoId: string, data: UpdatePhotoInput) {
    const photo = await prisma.photo.findUnique({ where: { id: photoId } })

    if (!photo || photo.albumId !== albumId) {
      throw new NotFoundError('Photo')
    }

    return prisma.photo.update({
      where: { id: photoId },
      data,
    })
  }

  async deletePhoto(albumId: string, photoId: string) {
    const photo = await prisma.photo.findFirst({
      where: { id: photoId, albumId },
      include: { album: { select: { coverImage: true } } },
    })
    if (!photo) throw new NotFoundError('Photo')

    const isCover = photo.album.coverImage === photo.url
    const filename = photo.url.split('/').pop() || ''

    // Delete DB record first
    await prisma.photo.delete({ where: { id: photoId } })

    // If this was the cover, null it out
    if (isCover) {
      await prisma.album.update({
        where: { id: albumId },
        data: { coverImage: null },
      })
    }

    // Then clean up file (best effort)
    if (filename) {
      const deleted = deleteUploadedFile(filename)
      if (!deleted) console.warn(`[albumService] Failed to delete file: ${filename}`)
    }
  }

  async reorderPhotos(albumId: string, photos: Array<{ id: string; sortOrder: number }>) {
    const album = await prisma.album.findUnique({ where: { id: albumId } })
    if (!album) {
      throw new NotFoundError('Album')
    }

    await prisma.$transaction(
      photos.map(({ id, sortOrder }) =>
        prisma.photo.updateMany({
          where: { id, albumId },
          data: { sortOrder },
        })
      )
    )
  }

  async setCover(albumId: string, photoUrl: string) {
    const album = await prisma.album.findUnique({ where: { id: albumId } })
    if (!album) throw new NotFoundError('Album')

    const photo = await prisma.photo.findFirst({ where: { albumId, url: photoUrl } })
    if (!photo) throw new ValidationError('photoUrl does not belong to this album')

    return prisma.album.update({
      where: { id: albumId },
      data: { coverImage: photoUrl },
    })
  }

  async getAdminAlbums() {
    const albums = await prisma.album.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: { select: { photos: true } },
        photos: {
          take: 1,
          orderBy: { sortOrder: 'asc' },
          select: { id: true, url: true },
        },
      },
    })
    return albums.map(({ _count, photos, ...album }) => ({
      ...album,
      photoCount: _count.photos,
      previewPhotos: photos,
    }))
  }
}

export const albumService = new AlbumService()
