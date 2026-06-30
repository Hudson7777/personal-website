import prisma from '../lib/prisma'
import { CreateThoughtInput, UpdateThoughtInput, QueryThoughtsInput } from '../schemas/thoughtSchema'
import { NotFoundError } from '../utils/errors'
import { visibilityWhere, Scope } from '../lib/visibility'

const thoughtInclude = {
  author: { select: { id: true, name: true, avatar: true } },
  tags: { include: { tag: true } },
} as const

function mapThoughtTags(thought: any) {
  return {
    ...thought,
    tags: thought.tags?.map((tt: any) => tt.tag) ?? [],
    excerpt: thought.excerpt || thought.content
      .replace(/<[^>]*>/g, '')
      .replace(/[{}\[\]",:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 250),
  }
}

export class ThoughtService {
  async getThoughts(query: QueryThoughtsInput, scope: Scope = 'public') {
    const { page, limit, tagSlug, published } = query
    const skip = (page - 1) * limit

    const where: any = { ...visibilityWhere(scope) }
    if (scope === 'admin' && published !== undefined) where.published = published
    if (tagSlug) {
      where.tags = { some: { tag: { slug: tagSlug } } }
    }

    const [thoughts, total] = await Promise.all([
      prisma.thought.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: thoughtInclude,
      }),
      prisma.thought.count({ where }),
    ])

    return { thoughts: thoughts.map(mapThoughtTags), total, page, limit }
  }

  async getThoughtById(id: string, includeUnpublished = false) {
    const where: any = { id }
    if (!includeUnpublished) where.published = true

    const thought = await prisma.thought.findFirst({
      where,
      include: thoughtInclude,
    })
    if (!thought) throw new NotFoundError('Thought')
    return mapThoughtTags(thought)
  }

  async createThought(data: CreateThoughtInput, authorId: string) {
    const { tagIds, ...rest } = data
    return mapThoughtTags(await prisma.thought.create({
      data: {
        ...rest,
        authorId,
        tags: tagIds?.length ? {
          create: tagIds.map(tagId => ({ tag: { connect: { id: tagId } } }))
        } : undefined,
      },
      include: thoughtInclude,
    }))
  }

  async updateThought(id: string, data: UpdateThoughtInput) {
    const { tagIds, ...rest } = data
    try {
      return mapThoughtTags(await prisma.thought.update({
        where: { id },
        data: {
          ...rest,
          tags: tagIds !== undefined ? {
            deleteMany: {},
            create: tagIds.map(tagId => ({ tag: { connect: { id: tagId } } }))
          } : undefined,
        },
        include: thoughtInclude,
      }))
    } catch (error: any) {
      if (error?.code === 'P2025') throw new NotFoundError('Thought')
      throw error
    }
  }

  async deleteThought(id: string) {
    try {
      await prisma.thought.delete({ where: { id } })
    } catch (error: any) {
      if (error?.code === 'P2025') throw new NotFoundError('Thought')
      throw error
    }
  }
}

export const thoughtService = new ThoughtService()
