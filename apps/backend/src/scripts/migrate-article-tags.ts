import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]/g, '')
    .replace(/-+/g, '-')
}

// Pre-defined tags to seed (from the old PRESET_TAGS in Thoughts.tsx + common article tags)
const SEED_TAGS = [
  { name: 'AI', color: '#8BA888' },
  { name: '职场', color: '#6AA8C6' },
  { name: '生活', color: '#D49A6A' },
  { name: '投资', color: '#B8A8D8' },
  { name: '读书', color: '#9DC49D' },
  { name: '随想', color: '#C4DCC4' },
  { name: '历史', color: '#E2B48A' },
  { name: '科技', color: '#8FBFD9' },
]

async function main() {
  console.log('Starting tag seed...')

  let created = 0
  let skipped = 0

  for (const tagData of SEED_TAGS) {
    try {
      await prisma.tag.upsert({
        where: { name: tagData.name },
        update: {},  // don't overwrite if exists
        create: {
          name: tagData.name,
          slug: generateSlug(tagData.name),
          color: tagData.color,
        },
      })
      created++
      console.log(`  + Tag: "${tagData.name}" (slug: ${generateSlug(tagData.name)})`)
    } catch (err) {
      skipped++
      console.error(`  x Failed: "${tagData.name}" — ${err}`)
    }
  }

  console.log(`\nTag seed complete: ${created} tags created/verified, ${skipped} failed`)
  console.log('NOTE: Old tags string data was lost when db:push dropped the column.')
  console.log('Article-tag associations must be re-added manually via the admin UI.')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
