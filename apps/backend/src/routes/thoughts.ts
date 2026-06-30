import { Router } from 'express'
import { thoughtController } from '../controllers/thoughtController'
import { authMiddleware, requireRole, optionalAuth } from '../middleware/auth'

const router = Router()

// Public (optionalAuth: admin token → admin scope 可见草稿；匿名 → public)
router.get('/', optionalAuth, thoughtController.getThoughts.bind(thoughtController))
router.get('/:id', optionalAuth, thoughtController.getThoughtById.bind(thoughtController))

// Protected
router.post('/', authMiddleware, requireRole('ADMIN'), thoughtController.createThought.bind(thoughtController))
router.put('/:id', authMiddleware, requireRole('ADMIN'), thoughtController.updateThought.bind(thoughtController))
router.delete('/:id', authMiddleware, requireRole('ADMIN'), thoughtController.deleteThought.bind(thoughtController))

export default router
