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

export const adminMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return sendError(res, 'Unauthorized', 'No token provided', 401)
  }

  if (!isAdminEmail(req.user.email)) {
    return sendError(res, 'Forbidden', 'Admin access required', 403)
  }

  return next()
}
