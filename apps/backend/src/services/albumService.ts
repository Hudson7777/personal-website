import prisma from '../lib/prisma'
import { CreateAlbumInput, UpdateAlbumInput, UpdatePhotoInput } from '../schemas/albumSchema'
import { NotFoundError, ValidationError, getErrorCode } from '../utils/errors'
import { deleteUploadedFile } from '../middleware/upload'
import { visibilityWhere, Scope } from '../lib/visibility'

// 封面在数据库里是 coverPhotoId 外键，对外 API 仍暴露 coverImage（URL 字符串）
function mapCoverImage<T extends { coverPhoto?: { url: string } | null }>(album: T) {
  const { coverPhoto, ...rest } = album
  return { ...rest, coverImage: coverPhoto?.url ?? null }
}

const coverPhotoInclude = { coverPhoto: { select: { url: true } } }

export class AlbumService {
  async getAlbums(scope: Scope = 'public') {
    const albums = await prisma.album.findMany({
      where: { ...visibilityWhere(scope) },
      orderBy: { sortOrder: 'asc' },
      include: {
        ...coverPhotoInclude,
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
      ...mapCoverImage(album),
      photoCount: album._count.photos,
      previewPhotos: album.photos,
      _count: undefined,
      photos: undefined,
    }))
  }

  async getAlbumById(id: string, scope: Scope = 'public') {
    const album = await prisma.album.findFirst({
      where: { id, ...visibilityWhere(scope) },
      include: {
        ...coverPhotoInclude,
        photos: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    if (!album) {
      throw new NotFoundError('Album')
    }

    return mapCoverImage(album)
  }

  async createAlbum(data: CreateAlbumInput) {
    const album = await prisma.album.create({
      data,
      include: {
        ...coverPhotoInclude,
        photos: true,
      },
    })

    return mapCoverImage(album)
  }

  async updateAlbum(id: string, data: UpdateAlbumInput) {
    try {
      const album = await prisma.album.update({
        where: { id },
        data,
        include: { ...coverPhotoInclude, photos: true },
      })
      return mapCoverImage(album)
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Album')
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

    // createManyAndReturn：单次往返批量插入（此前是 N 次 create 并发，N 张图 = N 次 Neon 往返）
    const photos = await prisma.photo.createManyAndReturn({
      data: files.map((file, i) => ({
        albumId,
        url: `/uploads/${file.filename}`,
        width: imageSizes[i]?.width ?? null,
        height: imageSizes[i]?.height ?? null,
      })),
    })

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
    })
    if (!photo) throw new NotFoundError('Photo')

    const filename = photo.url.split('/').pop() || ''

    // Delete DB record first（若是封面，coverPhotoId 由外键 SetNull 自动清空）
    await prisma.photo.delete({ where: { id: photoId } })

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

    const updated = await prisma.album.update({
      where: { id: albumId },
      data: { coverPhotoId: photo.id },
      include: coverPhotoInclude,
    })
    return mapCoverImage(updated)
  }

  async getAdminAlbums() {
    const albums = await prisma.album.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        ...coverPhotoInclude,
        _count: { select: { photos: true } },
        photos: {
          take: 1,
          orderBy: { sortOrder: 'asc' },
          select: { id: true, url: true },
        },
      },
    })
    return albums.map(({ _count, photos, ...album }) => ({
      ...mapCoverImage(album),
      photoCount: _count.photos,
      previewPhotos: photos,
    }))
  }
}

export const albumService = new AlbumService()
