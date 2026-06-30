import { Router } from 'express'
import { tagController } from '../controllers/tagController'
import { authMiddleware, requireRole } from '../middleware/auth'

const router = Router()

router.get('/', tagController.getAllTags.bind(tagController))
router.post('/', authMiddleware, requireRole('ADMIN'), tagController.createTag.bind(tagController))
router.put('/:id', authMiddleware, requireRole('ADMIN'), tagController.updateTag.bind(tagController))
router.delete('/:id', authMiddleware, requireRole('ADMIN'), tagController.deleteTag.bind(tagController))

export default router
