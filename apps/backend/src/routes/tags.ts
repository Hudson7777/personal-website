import { Router } from 'express'
import { tagController } from '../controllers/tagController'
import { authMiddleware, adminMiddleware } from '../middleware/auth'

const router = Router()

router.get('/', tagController.getAllTags.bind(tagController))
router.post('/', authMiddleware, adminMiddleware, tagController.createTag.bind(tagController))
router.put('/:id', authMiddleware, adminMiddleware, tagController.updateTag.bind(tagController))
router.delete('/:id', authMiddleware, adminMiddleware, tagController.deleteTag.bind(tagController))

export default router
