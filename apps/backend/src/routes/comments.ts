import { Router } from 'express'
import { authMiddleware, optionalAuth } from '../middleware/auth'
import { commentController } from '../controllers/commentController'

const router = Router({ mergeParams: true })

/**
 * 评论路由
 * 基础路径: /api/articles/:articleId/comments
 */

// 获取评论列表（匿名可读；带 admin token 时可读草稿文章的评论）
router.get('/', optionalAuth, commentController.getComments.bind(commentController))

// 创建评论（需要认证）
router.post('/', authMiddleware, commentController.createComment.bind(commentController))

// 更新评论（需要认证）
router.put('/:commentId', authMiddleware, commentController.updateComment.bind(commentController))

// 删除评论（需要认证）
router.delete('/:commentId', authMiddleware, commentController.deleteComment.bind(commentController))

export default router
