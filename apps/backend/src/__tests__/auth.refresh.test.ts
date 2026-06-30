import { describe, it, expect, beforeAll } from 'vitest'

// jwt utils 在调用时读取这些 env；测试环境单独注入
beforeAll(() => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-0123456789abcdef0123456789abcdef'
  process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-0123456789abcdef0123456789ab'
})

describe('JWT 重签不应崩溃 (H-1)', () => {
  it('verify(refresh) 后只取业务字段重签 access token，不抛 "Bad options.expiresIn"', async () => {
    const { generateRefreshToken, verifyRefreshToken, generateAccessToken } = await import('../utils/jwt')

    const rt = generateRefreshToken({ id: 'u1', email: 'a@b.com', role: 'READER', tokenVersion: 0 })
    const payload = verifyRefreshToken(rt)
    expect(payload).not.toBeNull()

    // 修复前：把含 iat/exp 的整个 payload 传给 generateAccessToken(expiresIn) 会抛错
    expect(() =>
      generateAccessToken({
        id: payload!.id,
        email: payload!.email,
        role: payload!.role,
        tokenVersion: payload!.tokenVersion,
      })
    ).not.toThrow()
  })
})
