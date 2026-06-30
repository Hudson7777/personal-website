import { Router } from 'express'
import { authMiddleware, requireRole } from '../middleware/auth'
import { adminController } from '../controllers/adminController'
import { albumController } from '../controllers/albumController'

const router = Router()

// All admin routes require auth + admin role
router.use(authMiddleware, requireRole('ADMIN'))

// Stats
router.get('/stats', adminController.getStats.bind(adminController))

// Comments management
router.get('/comments', adminController.getAllComments.bind(adminController))
router.patch('/comments/:id', adminController.updateCommentStatus.bind(adminController))
router.delete('/comments/:id', adminController.deleteComment.bind(adminController))

// Albums management (admin — includes drafts)
router.get('/albums', albumController.getAdminAlbums.bind(albumController))
router.get('/albums/:id', albumController.getAdminAlbumById.bind(albumController))

export default router
