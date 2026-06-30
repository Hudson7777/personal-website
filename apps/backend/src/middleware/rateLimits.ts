import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import type { AuthRequest } from './auth'

// 登录用户按 user id 分桶，匿名按规范化 IP（ipKeyGenerator 处理 IPv6 子网）
const keyByUserOrIp = (req: AuthRequest): string =>
  req.user?.id ? `u:${req.user.id}` : ipKeyGenerator(req.ip || '')

const tooMany = (message: string) => ({ success: false, error: 'Too many requests', message })

/** 评论创建：每分钟 5 条（按身份/IP） */
export const commentLimiter = rateLimit({
  windowMs: 60_000,
  max: 5,
  keyGenerator: keyByUserOrIp,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany('You are commenting too fast — slow down a moment.'),
})

/** 注册：每 15 分钟 5 次（按 IP，防批量刷号） */
export const registerLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 5,
  keyGenerator: (req: AuthRequest) => ipKeyGenerator(req.ip || ''),
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany('Too many registration attempts — please try again later.'),
})
