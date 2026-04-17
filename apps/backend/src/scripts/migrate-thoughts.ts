import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Starting thoughts migration...')

  // Fetch all thought articles — note: tags column is already dropped,
  // so we can only access fields that still exist on Article
  const thoughtArticles = await prisma.article.findMany({
    where: { category: 'thoughts' },
    select: {
      id: true,
      title: true,
      content: true,
      excerpt: true,
      published: true,
      authorId: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  console.log(`Found ${thoughtArticles.length} thought articles to migrate`)

  let migrated = 0
  let failed = 0

  for (const article of thoughtArticles) {
    try {
      await prisma.thought.create({
        data: {
          content: article.content,
          title: article.title || null,
          excerpt: article.excerpt || null,
          published: article.published,
          authorId: article.authorId,
          createdAt: article.createdAt,
          updatedAt: article.updatedAt,
        },
      })
      migrated++
      console.log(`  + Migrated: "${article.title || '(no title)'}"`)
    } catch (err) {
      failed++
      console.error(`  x Failed: "${article.title}" — ${err}`)
    }
  }

  console.log(`\nMigration complete: ${migrated} migrated, ${failed} failed`)
  console.log('NOTE: Original Article records with category=thoughts have NOT been deleted.')
  console.log('Verify the migration, then manually delete them if correct.')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
