import { describe, it, expect } from 'vitest'
import { queryArticlesSchema } from '../schemas/articleSchema'
import { queryThoughtsSchema } from '../schemas/thoughtSchema'

describe('published query parsing', () => {
  it('articles: ?published=false parses to false', () => {
    expect(queryArticlesSchema.parse({ published: 'false' }).published).toBe(false)
  })

  it('articles: ?published=true parses to true', () => {
    expect(queryArticlesSchema.parse({ published: 'true' }).published).toBe(true)
  })

  it('articles: omitted published stays undefined', () => {
    expect(queryArticlesSchema.parse({}).published).toBeUndefined()
  })

  it('thoughts: ?published=false parses to false', () => {
    expect(queryThoughtsSchema.parse({ published: 'false' }).published).toBe(false)
  })

  it('thoughts: ?published=true parses to true', () => {
    expect(queryThoughtsSchema.parse({ published: 'true' }).published).toBe(true)
  })

  it('thoughts: omitted published stays undefined', () => {
    expect(queryThoughtsSchema.parse({}).published).toBeUndefined()
  })
})
