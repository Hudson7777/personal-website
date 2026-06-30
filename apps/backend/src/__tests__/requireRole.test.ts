import { describe, it, expect, vi } from 'vitest'
import { requireRole } from '../middleware/auth'

function mockRes() {
  const res: any = {
    statusCode: 0,
    body: undefined,
    status(c: number) { this.statusCode = c; return this },
    json(b: any) { this.body = b; return this },
  }
  return res
}

describe('requireRole', () => {
  it('未认证 → 401', () => {
    const res = mockRes()
    const next = vi.fn()
    requireRole('ADMIN')({} as any, res, next)
    expect(res.statusCode).toBe(401)
    expect(next).not.toHaveBeenCalled()
  })

  it('READER 访问 ADMIN 路由 → 403', () => {
    const res = mockRes()
    const next = vi.fn()
    const req: any = { user: { id: 'u1', email: 'r@b.com', role: 'READER', tokenVersion: 0 } }
    requireRole('ADMIN')(req, res, next)
    expect(res.statusCode).toBe(403)
    expect(next).not.toHaveBeenCalled()
  })

  it('ADMIN 访问 ADMIN 路由 → 放行', () => {
    const res = mockRes()
    const next = vi.fn()
    const req: any = { user: { id: 'a1', email: 'a@b.com', role: 'ADMIN', tokenVersion: 0 } }
    requireRole('ADMIN')(req, res, next)
    expect(next).toHaveBeenCalledOnce()
  })
})
