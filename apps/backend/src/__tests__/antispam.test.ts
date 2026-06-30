import { describe, it, expect } from 'vitest'
import { isLikelySpam } from '../lib/antispam'

describe('isLikelySpam', () => {
  it('正常评论 → 非垃圾', () => {
    expect(isLikelySpam('Great article, really enjoyed the section on Prisma.')).toBe(false)
    expect(isLikelySpam('我觉得这篇写得不错，受教了。')).toBe(false)
  })

  it('链接 ≥ 3 → 垃圾', () => {
    expect(isLikelySpam('buy here http://a.com http://b.com https://c.com')).toBe(true)
  })

  it('长文本全大写吼叫 → 垃圾', () => {
    expect(isLikelySpam('CLICK HERE NOW TO WIN A FREE IPHONE RIGHT AWAY')).toBe(true)
  })

  it('长重复字符 → 垃圾', () => {
    expect(isLikelySpam('soooooooooooo good')).toBe(true)
  })

  it('短的大写缩写不误伤', () => {
    expect(isLikelySpam('TIL the API uses JWT, nice.')).toBe(false)
  })
})
