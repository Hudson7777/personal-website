import { Prisma } from '@prisma/client'
import prisma from '../lib/prisma'
import { CreateArticleInput, UpdateArticleInput, QueryArticlesInput } from '../schemas/articleSchema'
import { NotFoundError, getErrorCode } from '../utils/errors'
import { visibilityWhere, Scope } from '../lib/visibility'

// Keep in sync with computeReadTime in packages/shared/src/types.ts (200 wpm)
function calculateReadTime(content: string): number {
  const text = content.replace(/<[^>]*>/g, '').replace(/[{}[\]",:]/g, ' ')
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

function mapArticleTags<T extends {
  tags?: { tag: unknown }[]
  comments?: unknown[]
  _count?: { comments: number } | null
}>(article: T) {
  return {
    ...article,
    tags: article.tags?.map((at) => at.tag) ?? [],
    commentCount: article._count?.comments ?? article.comments?.length ?? 0,
  }
}

const articleInclude = {
  author: { select: { id: true, name: true, avatar: true } },
  tags: { include: { tag: true } },
  _count: { select: { comments: true } },
}

export class ArticleService {
  async getArticles(query: QueryArticlesInput, scope: Scope = 'public') {
    const { page, limit, category, published, search, sort } = query

    const where: Prisma.ArticleWhereInput = { ...visibilityWhere(scope) }

    if (category) {
      where.category = category
    }

    if (scope === 'admin' && published !== undefined) {
      where.published = published
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { excerpt: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ]
    }

    const skip = (page - 1) * limit

    let orderBy: Prisma.ArticleOrderByWithRelationInput = { createdAt: 'desc' }
    if (sort === 'oldest') {
      orderBy = { createdAt: 'asc' }
    } else if (sort === 'popular') {
      orderBy = { updatedAt: 'desc' }
    }

    const [articles, total] = await Promise.all([
      prisma.article.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: articleInclude,
      }),
      prisma.article.count({ where }),
    ])

    return {
      articles: articles.map((article) => mapArticleTags(article)),
      total,
      page,
      limit,
    }
  }

  async getArticleById(id: string, scope: Scope = 'public') {
    const article = await prisma.article.findFirst({
      where: { id, ...visibilityWhere(scope) },
      include: {
        author: { select: { id: true, name: true, avatar: true } },
        tags: { include: { tag: true } },
        comments: {
          include: {
            author: { select: { id: true, name: true, avatar: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!article) {
      throw new NotFoundError('Article')
    }

    return mapArticleTags(article)
  }

  async createArticle(data: CreateArticleInput, authorId: string) {
    const readTime = calculateReadTime(data.content)
    const { tagIds, ...rest } = data

    const article = await prisma.article.create({
      data: {
        title: rest.title,
        content: rest.content,
        category: rest.category,
        excerpt: rest.excerpt,
        coverImage: rest.coverImage,
        readTime,
        published: rest.published ?? false,
        authorId,
        tags: tagIds?.length ? {
          create: tagIds.map(tagId => ({ tag: { connect: { id: tagId } } }))
        } : undefined,
      },
      include: articleInclude,
    })

    return mapArticleTags(article)
  }

  async updateArticle(id: string, data: UpdateArticleInput) {
    const readTime = data.content ? calculateReadTime(data.content) : undefined
    const { tagIds, ...rest } = data

    try {
      const article = await prisma.article.update({
        where: { id },
        data: {
          ...rest,
          readTime,
          tags: tagIds !== undefined ? {
            deleteMany: {},
            create: tagIds.map(tagId => ({ tag: { connect: { id: tagId } } }))
          } : undefined,
        },
        include: articleInclude,
      })

      return mapArticleTags(article)
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Article')
      throw error
    }
  }

  async deleteArticle(id: string) {
    try {
      await prisma.article.delete({
        where: { id },
      })
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Article')
      throw error
    }
  }

  async getRelatedArticles(articleId: string, limit: number = 3) {
    const article = await prisma.article.findUnique({
      where: { id: articleId },
      select: { category: true },
    })

    if (!article) {
      throw new NotFoundError('Article')
    }

    const relatedArticles = await prisma.article.findMany({
      where: {
        category: article.category,
        id: { not: articleId },
        published: true,
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: articleInclude,
    })

    return relatedArticles.map((a) => mapArticleTags(a))
  }
}

export const articleService = new ArticleService()
