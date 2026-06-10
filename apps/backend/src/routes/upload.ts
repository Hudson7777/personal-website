import { Router } from 'express'
import { uploadSingle, uploadMultiple } from '../middleware/upload'
import { authMiddleware, adminMiddleware } from '../middleware/auth'
import { uploadController } from '../controllers/uploadController'

const router = Router()

/**
 * 文件上传路由（仅管理员）
 */

// 上传单个文件
router.post('/', authMiddleware, adminMiddleware, uploadSingle, uploadController.uploadFile.bind(uploadController))

// 上传多个文件
router.post('/multiple', authMiddleware, adminMiddleware, uploadMultiple, uploadController.uploadFiles.bind(uploadController))

// 删除文件
router.delete('/:filename', authMiddleware, adminMiddleware, uploadController.deleteFile.bind(uploadController))

export default router
