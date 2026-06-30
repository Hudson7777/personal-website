import { Request, Response, NextFunction } from 'express'
import type { UserRole } from '@prisma/client'
import { verifyAccessToken } from '../utils/jwt'
import { sendError } from '../utils/response'
import prisma from '../lib/prisma'

export interface AuthRequest extends Request {
  user?: {
    id: string
    email: string
    role: UserRole
    tokenVersion: number
  }
}

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1]

    if (!token) {
      return sendError(res, 'Unauthorized', 'No token provided', 401)
    }

    const payload = verifyAccessToken(token)
    if (!payload) {
      return sendError(res, 'Unauthorized', 'Invalid token', 401)
    }

    // 校验用户仍存在且 token 未被吊销（tokenVersion 自增即失效旧 token）
    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, email: true, role: true, tokenVersion: true },
    })
    if (!user || user.tokenVersion !== payload.tokenVersion) {
      return sendError(res, 'Unauthorized', 'Session expired', 401)
    }

    req.user = user
    return next()
  } catch (error) {
    return next(error)
  }
}

/**
 * 可选鉴权：带有效 token 就填充 req.user，没有/无效也放行（不报错）。
 * 用于公开读路由——匿名按 public scope，管理员带 token 则可见草稿（admin scope）。
 * 为避免给每个公开读请求增加一次 DB 往返，这里只信任 token 声明（role/tokenVersion）；
 * 仅影响"是否能看到草稿"，且 access token 短时效，风险可接受。写操作仍走 authMiddleware 的 DB 校验。
 */
export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (token) {
    const payload = verifyAccessToken(token)
    if (payload) {
      req.user = {
        id: payload.id,
        email: payload.email,
        role: payload.role,
        tokenVersion: payload.tokenVersion,
      }
    }
  }
  return next()
}

/**
 * 角色授权中间件（替代旧的 env 白名单 adminMiddleware）。
 * 必须挂在 authMiddleware 之后。ADMIN 路由用 requireRole('ADMIN')。
 */
export const requireRole = (role: UserRole) => (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return sendError(res, 'Unauthorized', 'No token provided', 401)
  }
  if (req.user.role !== role) {
    return sendError(res, 'Forbidden', 'Insufficient permissions', 403)
  }
  return next()
}
