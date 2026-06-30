/**
 * Production database initialization script
 * Usage: railway run pnpm db:init-production
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Initializing production database...\n')

  try {
    console.log('1. Checking database connection...')
    await prisma.$queryRaw`SELECT 1`
    console.log('Database connection successful\n')

    console.log('2. Checking database schema...')
    const tables = await prisma.$queryRaw`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `
    console.log(`Found ${(tables as unknown[]).length} tables\n`)

    console.log('3. Checking if data needs to be initialized...')
    const userCount = await prisma.user.count()
    const articleCount = await prisma.article.count()

    if (userCount === 0) {
      console.log('No users found, initializing seed data...\n')

      const user = await prisma.user.create({
        data: {
          email: 'admin@example.com',
          password: 'hashed_password_here',
          name: 'Hudson',
          bio: 'A passionate developer and content creator',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop',
        },
      })
      console.log(`User created: ${user.id}`)

      const tags = await Promise.all([
        prisma.tag.create({ data: { name: 'AI', slug: 'ai' } }),
        prisma.tag.create({ data: { name: 'Machine Learning', slug: 'machine-learning' } }),
        prisma.tag.create({ data: { name: 'Future', slug: 'future' } }),
        prisma.tag.create({ data: { name: 'Technology', slug: 'technology' } }),
        prisma.tag.create({ data: { name: 'History', slug: 'history' } }),
        prisma.tag.create({ data: { name: 'Renaissance', slug: 'renaissance' } }),
        prisma.tag.create({ data: { name: 'Culture', slug: 'culture' } }),
        prisma.tag.create({ data: { name: 'Art', slug: 'art' } }),
        prisma.tag.create({ data: { name: 'Investment', slug: 'investment' } }),
        prisma.tag.create({ data: { name: 'Finance', slug: 'finance' } }),
      ])
      console.log(`Tags created: ${tags.length}`)

      const articles = await Promise.all([
        prisma.article.create({
          data: {
            title: 'The Future of AI: Opportunities and Challenges',
            excerpt: 'Exploring the transformative potential of artificial intelligence and the challenges we need to address.',
            content: JSON.stringify({
              type: 'doc',
              content: [
                {
                  type: 'heading',
                  attrs: { level: 1 },
                  content: [{ type: 'text', text: 'The Future of AI: Opportunities and Challenges' }],
                },
              ],
            }),
            category: 'ai',
            coverImage: 'https://images.unsplash.com/photo-1677442d019cecf8d5a594b4e1d0b5c5?w=800&h=400&fit=crop',
            published: true,
            authorId: user.id,
          },
        }),
        prisma.article.create({
          data: {
            title: 'The Renaissance: A Rebirth of Human Potential',
            excerpt: 'Understanding the transformative period that shaped modern civilization.',
            content: JSON.stringify({
              type: 'doc',
              content: [
                {
                  type: 'heading',
                  attrs: { level: 1 },
                  content: [{ type: 'text', text: 'The Renaissance: A Rebirth of Human Potential' }],
                },
              ],
            }),
            category: 'history',
            coverImage: 'https://images.unsplash.com/photo-1578301978162-7aae4d755744?w=800&h=400&fit=crop',
            published: true,
            authorId: user.id,
          },
        }),
      ])
      console.log(`Articles created: ${articles.length}\n`)
    } else {
      console.log(`Database already initialized`)
      console.log(`   Users: ${userCount}`)
      console.log(`   Articles: ${articleCount}\n`)
    }

    console.log('Production database initialization completed!')
  } catch (error) {
    console.error('Error initializing database:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
