import { Router } from 'express'
import { articleController } from '../controllers/articleController'
import { authMiddleware, adminMiddleware, optionalAuth } from '../middleware/auth'
import commentsRouter from './comments'

const router = Router()

// Public reads (optionalAuth: admin token → admin scope 可见草稿；匿名 → public)
router.get('/',          optionalAuth, articleController.getArticles.bind(articleController))
router.get('/:id/related', optionalAuth, articleController.getRelatedArticles.bind(articleController))
router.get('/:id',       optionalAuth, articleController.getArticleById.bind(articleController))

// Comments (has its own auth per operation)
router.use('/:articleId/comments', commentsRouter)

// Protected writes — require admin auth
router.post('/',    authMiddleware, adminMiddleware, articleController.createArticle.bind(articleController))
router.put('/:id',  authMiddleware, adminMiddleware, articleController.updateArticle.bind(articleController))
router.delete('/:id', authMiddleware, adminMiddleware, articleController.deleteArticle.bind(articleController))

export default router
