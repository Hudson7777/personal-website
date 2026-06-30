import { describe, it, expect, vi, beforeAll } from 'vitest'

// jwt utils 在调用时读取这些 env；测试环境单独注入
beforeAll(() => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-0123456789abcdef0123456789abcdef'
  process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-0123456789abcdef0123456789ab'
})

describe('POST /auth/refresh — 重签不应崩溃 (H-1)', () => {
  it('用合法 refresh token 调用 refresh，返回新 accessToken 且不进 error 分支', async () => {
    const { generateRefreshToken } = await import('../utils/jwt')
    const { authController } = await import('../controllers/authController')

    const refreshToken = generateRefreshToken({ id: 'u1', email: 'a@b.com' })
    const req: any = { body: { refreshToken } }
    let jsonBody: any
    const res: any = {
      status() { return this },
      json(b: any) { jsonBody = b; return this },
    }
    const next = vi.fn()

    await authController.refresh(req, res, next)

    // 修复前：generateAccessToken(含 exp 的 payload) 抛错 → next(error) 被调用、无 accessToken
    expect(next).not.toHaveBeenCalled()
    expect(jsonBody?.data?.accessToken).toBeTruthy()
  })
})
