import { Router } from 'express'
import { authController } from '../controllers/authController'
import { authMiddleware } from '../middleware/auth'
import { registerLimiter } from '../middleware/rateLimits'

const router = Router()

// Public
router.post('/register', registerLimiter, authController.register.bind(authController))
router.post('/login',    authController.login.bind(authController))
router.post('/refresh',  authController.refresh.bind(authController))

// Protected — require auth
router.post('/logout',     authMiddleware, authController.logout.bind(authController))
router.get('/me',          authMiddleware, authController.getMe.bind(authController))
router.put('/profile',     authMiddleware, authController.updateProfile.bind(authController))

export default router
