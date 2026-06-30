import { describe, it, expect } from 'vitest'
import { visibilityWhere } from '../lib/visibility'

describe('visibilityWhere', () => {
  it('public scope only allows published content', () => {
    expect(visibilityWhere('public')).toEqual({ published: true })
  })

  it('admin scope has no restriction', () => {
    expect(visibilityWhere('admin')).toEqual({})
  })
})
