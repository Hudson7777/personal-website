import { Prisma } from '@prisma/client'
import prisma from '../lib/prisma'
import { CreateTagInput, UpdateTagInput } from '../schemas/tagSchema'
import { NotFoundError, ConflictError, getErrorCode } from '../utils/errors'

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]/g, '')
    .replace(/-+/g, '-')
}

export class TagService {
  async getAllTags() {
    const tags = await prisma.tag.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { articles: true, thoughts: true } },
      },
    })
    return tags.map(({ _count, ...tag }) => ({
      ...tag,
      articleCount: _count.articles,
      thoughtCount: _count.thoughts,
    }))
  }

  async createTag(data: CreateTagInput) {
    const slug = toSlug(data.name)
    try {
      return await prisma.tag.create({
        data: { name: data.name, slug, color: data.color },
      })
    } catch (error) {
      if (getErrorCode(error) === 'P2002') throw new ConflictError(`Tag "${data.name}" already exists`)
      throw error
    }
  }

  async updateTag(id: string, data: UpdateTagInput) {
    const updateData: Prisma.TagUpdateInput = {}
    if (data.name !== undefined) {
      updateData.name = data.name
      updateData.slug = toSlug(data.name)
    }
    if (data.color !== undefined) updateData.color = data.color

    try {
      return await prisma.tag.update({ where: { id }, data: updateData })
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Tag')
      if (getErrorCode(error) === 'P2002') throw new ConflictError(`Tag name already exists`)
      throw error
    }
  }

  async deleteTag(id: string) {
    try {
      await prisma.tag.delete({ where: { id } })
    } catch (error) {
      if (getErrorCode(error) === 'P2025') throw new NotFoundError('Tag')
      throw error
    }
  }
}

export const tagService = new TagService()
