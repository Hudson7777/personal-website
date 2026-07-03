import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../lib/prisma', () => ({
  default: {
    article: { findUnique: vi.fn() },
    comment: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn() },
  },
}))

import prisma from '../lib/prisma'
import { commentService } from '../services/commentService'

const db = prisma as unknown as {
  article: { findUnique: ReturnType<typeof vi.fn> }
  comment: {
    findUnique: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    create: ReturnType<typeof vi.fn>
  }
}

const spamContent = 'buy https://a.com https://b.com https://c.com'

describe('updateComment 反垃圾重检', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.comment.findUnique.mockResolvedValue({
      id: 'c1', authorId: 'u1', deletedAt: null, status: 'VISIBLE', articleId: 'a1',
    })
    db.comment.update.mockResolvedValue({ id: 'c1', author: { id: 'u1', name: 'n', avatar: null } })
  })

  it('非 admin 编辑为垃圾内容 → status 重置为 PENDING', async () => {
    await commentService.updateComment('c1', spamContent, 'u1', false)
    expect(db.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { content: spamContent, status: 'PENDING' } })
    )
  })

  it('非 admin 编辑为正常内容 → 不动 status', async () => {
    await commentService.updateComment('c1', 'a normal reply', 'u1', false)
    expect(db.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { content: 'a normal reply' } })
    )
  })

  it('admin 编辑垃圾内容 → 不动 status', async () => {
    db.comment.findUnique.mockResolvedValue({
      id: 'c1', authorId: 'other', deletedAt: null, status: 'VISIBLE', articleId: 'a1',
    })
    await commentService.updateComment('c1', spamContent, 'admin1', true)
    expect(db.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { content: spamContent } })
    )
  })
})

describe('createComment 父评论状态校验', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.article.findUnique.mockResolvedValue({ id: 'a1', published: true })
    db.comment.create.mockResolvedValue({ id: 'c2', author: { id: 'u1', name: 'n', avatar: null } })
  })

  it('回复 PENDING 父评论 → 抛 ValidationError', async () => {
    db.comment.findUnique.mockResolvedValue({
      id: 'p1', articleId: 'a1', deletedAt: null, status: 'PENDING',
    })
    await expect(
      commentService.createComment('a1', 'u1', 'a reply', 'p1')
    ).rejects.toThrowError(/not visible/i)
    expect(db.comment.create).not.toHaveBeenCalled()
  })

  it('回复 VISIBLE 父评论 → 正常创建', async () => {
    db.comment.findUnique.mockResolvedValue({
      id: 'p1', articleId: 'a1', deletedAt: null, status: 'VISIBLE',
    })
    await commentService.createComment('a1', 'u1', 'a reply', 'p1')
    expect(db.comment.create).toHaveBeenCalledOnce()
  })
})
