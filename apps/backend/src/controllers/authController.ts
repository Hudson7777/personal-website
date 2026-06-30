import { Request, Response, NextFunction } from 'express'
import bcryptjs from 'bcryptjs'
import { userService } from '../services/userService'
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt'
import { registerSchema } from '../schemas/authSchema'
import { sendSuccess, sendError } from '../utils/response'
import { AuthRequest } from '../middleware/auth'
import prisma from '../lib/prisma'

// 用户不存在时也跑一次真实 bcrypt 比对，抹平"邮箱是否注册"的响应时序差异
const DUMMY_HASH = bcryptjs.hashSync('dummy-password-for-constant-time', 12)

export class AuthController {
  /**
   * 登录（reader / admin 通用，权限由 role 决定）
   * POST /api/auth/login
   */
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body

      if (!email || !password) {
        return sendError(res, 'Validation Error', 'Email and password are required', 400)
      }

      const user = await userService.findByEmail(String(email).toLowerCase().trim())

      // 时序抹平：无论用户是否存在都做一次比对
      const ok = await bcryptjs.compare(password, user?.password ?? DUMMY_HASH)
      if (!user || !ok) {
        return sendError(res, 'Unauthorized', 'Invalid credentials', 401)
      }

      const tokenPayload = { id: user.id, email: user.email, role: user.role, tokenVersion: user.tokenVersion }
      const accessToken = generateAccessToken(tokenPayload)
      const refreshToken = generateRefreshToken(tokenPayload)

      sendSuccess(
        res,
        {
          user: { id: user.id, email: user.email, name: user.name, role: user.role },
          accessToken,
          refreshToken,
        },
        'Login successful',
        200
      )
    } catch (error) {
      next(error)
    }
  }

  /**
   * 读者注册
   * POST /api/auth/register
   */
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const data = registerSchema.parse(req.body)
      const user = await userService.createReader(data)

      const tokenPayload = { id: user.id, email: user.email, role: user.role, tokenVersion: user.tokenVersion }
      const accessToken = generateAccessToken(tokenPayload)
      const refreshToken = generateRefreshToken(tokenPayload)

      sendSuccess(
        res,
        {
          user: { id: user.id, email: user.email, name: user.name, role: user.role },
          accessToken,
          refreshToken,
        },
        'Registration successful',
        201
      )
    } catch (error) {
      next(error)
    }
  }

  /**
   * 刷新 Token
   * POST /api/auth/refresh
   */
  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body

      if (!refreshToken) {
        return sendError(res, 'Validation Error', 'Refresh token is required', 400)
      }

      const payload = verifyRefreshToken(refreshToken)
      if (!payload) {
        return sendError(res, 'Unauthorized', 'Invalid refresh token', 401)
      }

      // 校验用户仍存在且 token 未被吊销（与 authMiddleware 一致）
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, email: true, role: true, tokenVersion: true },
      })
      if (!user || user.tokenVersion !== payload.tokenVersion) {
        return sendError(res, 'Unauthorized', 'Session expired', 401)
      }

      // 重签 access token——只取当前字段，避免 jwt.sign(expiresIn) 因带入 iat/exp 抛错（H-1）
      const accessToken = generateAccessToken({
        id: user.id,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion,
      })

      sendSuccess(res, { accessToken }, 'Token refreshed successfully', 200)
    } catch (error) {
      next(error)
    }
  }

  /**
   * 登出：自增 tokenVersion，立即吊销该用户所有已签发 token
   * POST /api/auth/logout （需 authMiddleware）
   */
  async logout(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) return sendError(res, 'Unauthorized', 'Not authenticated', 401)
      await prisma.user.update({
        where: { id: req.user.id },
        data: { tokenVersion: { increment: 1 } },
      })
      sendSuccess(res, {}, 'Logout successful', 200)
    } catch (error) {
      next(error)
    }
  }

  /**
   * 获取当前用户资料
   * GET /api/auth/me
   */
  async getMe(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'Unauthorized', 'Not authenticated', 401)

      const user = await userService.getProfile(userId)

      if (!user) return sendError(res, 'Not Found', 'User not found', 404)
      sendSuccess(res, user, 'Profile retrieved')
    } catch (error) {
      next(error)
    }
  }

  /**
   * 更新当前用户资料
   * PUT /api/auth/profile
   */
  async updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id
      if (!userId) return sendError(res, 'Unauthorized', 'Not authenticated', 401)

      const { name, bio, avatar } = req.body

      const updated = await userService.updateProfile(userId, {
        ...(name !== undefined && { name }),
        ...(bio !== undefined && { bio }),
        ...(avatar !== undefined && { avatar }),
      })

      sendSuccess(res, updated, 'Profile updated')
    } catch (error) {
      next(error)
    }
  }
}

export const authController = new AuthController()
