import prisma from '../lib/prisma'

export class SeoService {
  async getPublishedArticles() {
    return prisma.article.findMany({
      where: { published: true },
      select: { id: true, category: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    })
  }

  async getPublishedAlbums() {
    return prisma.album.findMany({
      where: { published: true },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    })
  }
}

export const seoService = new SeoService()
