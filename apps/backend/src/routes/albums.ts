import { Router } from 'express'
import { albumController } from '../controllers/albumController'
import { authMiddleware, adminMiddleware } from '../middleware/auth'
import { upload } from '../middleware/upload'

const router = Router()

// Public routes
router.get('/', albumController.getAlbums.bind(albumController))
router.get('/:id', albumController.getAlbumById.bind(albumController))

// Protected routes — IMPORTANT: /reorder must be registered BEFORE /:photoId
router.post('/:id/photos', authMiddleware, adminMiddleware, upload.array('photos', 20), albumController.addPhotos.bind(albumController))
router.put('/:id/photos/reorder', authMiddleware, adminMiddleware, albumController.reorderPhotos.bind(albumController))
router.put('/:albumId/photos/:photoId', authMiddleware, adminMiddleware, albumController.updatePhoto.bind(albumController))
router.delete('/:albumId/photos/:photoId', authMiddleware, adminMiddleware, albumController.deletePhoto.bind(albumController))
router.put('/:id/cover', authMiddleware, adminMiddleware, albumController.setCover.bind(albumController))
router.post('/', authMiddleware, adminMiddleware, albumController.createAlbum.bind(albumController))
router.put('/:id', authMiddleware, adminMiddleware, albumController.updateAlbum.bind(albumController))
router.delete('/:id', authMiddleware, adminMiddleware, albumController.deleteAlbum.bind(albumController))

export default router
