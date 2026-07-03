import { Request, Response, NextFunction } from 'express'
import sizeOf from 'image-size'
import fs from 'fs'
import { albumService } from '../services/albumService'
import {
  createAlbumSchema,
  updateAlbumSchema,
  updatePhotoSchema,
  reorderPhotosSchema,
  setCoverSchema,
} from '../schemas/albumSchema'
import { sendSuccess, sendError } from '../utils/response'
import { AuthRequest } from '../middleware/auth'
import { Scope } from '../lib/visibility'

export class AlbumController {
  async getAlbums(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const scope: Scope = req.user?.role === 'ADMIN' ? 'admin' : 'public'
      const albums = await albumService.getAlbums(scope)
      sendSuccess(res, albums, 'Albums retrieved successfully')
    } catch (error) {
      next(error)
    }
  }

  async getAlbumById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const scope: Scope = req.user?.role === 'ADMIN' ? 'admin' : 'public'
      const album = await albumService.getAlbumById(req.params.id, scope)
      sendSuccess(res, album, 'Album retrieved successfully')
    } catch (error) {
      next(error)
    }
  }

  async createAlbum(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = createAlbumSchema.parse(req.body)
      const album = await albumService.createAlbum(data)
      sendSuccess(res, album, 'Album created successfully', 201)
    } catch (error) {
      next(error)
    }
  }

  async updateAlbum(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = updateAlbumSchema.parse(req.body)
      const album = await albumService.updateAlbum(req.params.id, data)
      sendSuccess(res, album, 'Album updated successfully')
    } catch (error) {
      next(error)
    }
  }

  async deleteAlbum(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await albumService.deleteAlbum(req.params.id)
      sendSuccess(res, null, 'Album deleted successfully')
    } catch (error) {
      next(error)
    }
  }

  async addPhotos(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const files = req.files as Express.Multer.File[]
      if (!files || files.length === 0) {
        return sendError(res, 'Bad Request', 'No files uploaded', 400)
      }
      const imageSizes = files.map((file) => {
        const { width, height } = sizeOf(fs.readFileSync(file.path))
        return { width: width ?? 0, height: height ?? 0 }
      })
      const photos = await albumService.addPhotos(req.params.id, files, imageSizes)
      sendSuccess(res, photos, 'Photos added successfully', 201)
    } catch (error) {
      next(error)
    }
  }

  async updatePhoto(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = updatePhotoSchema.parse(req.body)
      const photo = await albumService.updatePhoto(req.params.albumId, req.params.photoId, data)
      sendSuccess(res, photo, 'Photo updated successfully')
    } catch (error) {
      next(error)
    }
  }

  async deletePhoto(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await albumService.deletePhoto(req.params.albumId, req.params.photoId)
      sendSuccess(res, null, 'Photo deleted successfully')
    } catch (error) {
      next(error)
    }
  }

  async reorderPhotos(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = reorderPhotosSchema.parse(req.body)
      await albumService.reorderPhotos(req.params.id, data.photos)
      sendSuccess(res, null, 'Photos reordered successfully')
    } catch (error) {
      next(error)
    }
  }

  async setCover(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = setCoverSchema.parse(req.body)
      await albumService.setCover(req.params.id, data.photoUrl)
      sendSuccess(res, null, 'Cover updated successfully')
    } catch (error) {
      next(error)
    }
  }

  async getAdminAlbums(req: Request, res: Response, next: NextFunction) {
    try {
      const albums = await albumService.getAdminAlbums()
      sendSuccess(res, albums, 'Albums retrieved successfully')
    } catch (error) {
      next(error)
    }
  }

  async getAdminAlbumById(req: Request, res: Response, next: NextFunction) {
    try {
      const album = await albumService.getAlbumById(req.params.id, 'admin')
      sendSuccess(res, album, 'Album retrieved successfully')
    } catch (error) {
      next(error)
    }
  }
}

export const albumController = new AlbumController()
