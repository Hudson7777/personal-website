import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken } from '../utils/jwt'
import { isAdminEmail } from '../utils/adminEmails'
import { sendError } from '../utils/response'

export interface AuthRequest extends Request {
  user?: {
    id: string
    email: string
  }
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1]

  if (!token) {
    return sendError(res, 'Unauthorized', 'No token provided', 401)
  }

  const payload = verifyAccessToken(token)
  if (!payload) {
    return sendError(res, 'Unauthorized', 'Invalid token', 401)
  }

  req.user = payload
  return next()
}

/**
 * 可选鉴权：带有效 token 就填充 req.user，没有/无效也放行（不报错）。
 * 用于公开读路由——匿名按 public scope，管理员带 token 则可见草稿（admin scope）。
 */
export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (token) {
    const payload = verifyAccessToken(token)
    if (payload) req.user = payload
  }
  return next()
}

export const adminMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return sendError(res, 'Unauthorized', 'No token provided', 401)
  }

  if (!isAdminEmail(req.user.email)) {
    return sendError(res, 'Forbidden', 'Admin access required', 403)
  }

  return next()
}
