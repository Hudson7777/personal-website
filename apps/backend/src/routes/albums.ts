import { Router } from 'express'
import { albumController } from '../controllers/albumController'
import { authMiddleware, requireRole } from '../middleware/auth'
import { upload } from '../middleware/upload'

const router = Router()

// Public routes
router.get('/', albumController.getAlbums.bind(albumController))
router.get('/:id', albumController.getAlbumById.bind(albumController))

// Protected routes — IMPORTANT: /reorder must be registered BEFORE /:photoId
router.post('/:id/photos', authMiddleware, requireRole('ADMIN'), upload.array('photos', 20), albumController.addPhotos.bind(albumController))
router.put('/:id/photos/reorder', authMiddleware, requireRole('ADMIN'), albumController.reorderPhotos.bind(albumController))
router.put('/:albumId/photos/:photoId', authMiddleware, requireRole('ADMIN'), albumController.updatePhoto.bind(albumController))
router.delete('/:albumId/photos/:photoId', authMiddleware, requireRole('ADMIN'), albumController.deletePhoto.bind(albumController))
router.put('/:id/cover', authMiddleware, requireRole('ADMIN'), albumController.setCover.bind(albumController))
router.post('/', authMiddleware, requireRole('ADMIN'), albumController.createAlbum.bind(albumController))
router.put('/:id', authMiddleware, requireRole('ADMIN'), albumController.updateAlbum.bind(albumController))
router.delete('/:id', authMiddleware, requireRole('ADMIN'), albumController.deleteAlbum.bind(albumController))

export default router
