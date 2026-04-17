import { Router } from 'express'
import { thoughtController } from '../controllers/thoughtController'
import { authMiddleware, adminMiddleware } from '../middleware/auth'

const router = Router()

// Public
router.get('/', thoughtController.getThoughts.bind(thoughtController))
router.get('/:id', thoughtController.getThoughtById.bind(thoughtController))

// Protected
router.post('/', authMiddleware, adminMiddleware, thoughtController.createThought.bind(thoughtController))
router.put('/:id', authMiddleware, adminMiddleware, thoughtController.updateThought.bind(thoughtController))
router.delete('/:id', authMiddleware, adminMiddleware, thoughtController.deleteThought.bind(thoughtController))

export default router
