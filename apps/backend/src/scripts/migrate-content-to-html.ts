import fs from 'fs'
import path from 'path'
import { marked } from 'marked'
import { generateHTML } from '@tiptap/html'
import StarterKit from '@tiptap/starter-kit'
import prisma from '../lib/prisma'

// One-off migration: unify Article/Thought content to HTML.
// Legacy formats: Markdown (seeded articles) and TipTap JSON (thoughts).

const isHtml = (content: string) => content.trimStart().startsWith('<')
const isTipTapJson = (content: string) => {
  if (!content.trimStart().startsWith('{')) return false
  try {
    return JSON.parse(content)?.type === 'doc'
  } catch {
    return false
  }
}

async function main() {
  const articles = await prisma.article.findMany({
    select: { id: true, title: true, content: true },
  })
  const thoughts = await prisma.thought.findMany({
    select: { id: true, title: true, content: true },
  })

  const backupDir = path.join(__dirname, '../../backups')
  fs.mkdirSync(backupDir, { recursive: true })
  const backupFile = path.join(backupDir, `content-backup-${Date.now()}.json`)
  fs.writeFileSync(backupFile, JSON.stringify({ articles, thoughts }, null, 2))
  console.log(`Backup written: ${backupFile}`)

  let converted = 0
  let skipped = 0

  for (const article of articles) {
    if (isHtml(article.content)) {
      skipped++
      continue
    }
    const html = marked.parse(article.content) as string
    await prisma.article.update({ where: { id: article.id }, data: { content: html } })
    converted++
    console.log(`article markdown -> html: ${article.id} ${article.title}`)
  }

  for (const thought of thoughts) {
    if (isHtml(thought.content)) {
      skipped++
      continue
    }
    const html = isTipTapJson(thought.content)
      ? generateHTML(JSON.parse(thought.content), [StarterKit])
      : (marked.parse(thought.content) as string)
    await prisma.thought.update({ where: { id: thought.id }, data: { content: html } })
    converted++
    console.log(`thought ${isTipTapJson(thought.content) ? 'tiptap-json' : 'markdown'} -> html: ${thought.id} ${thought.title ?? '(untitled)'}`)
  }

  console.log(`Done. ${converted} converted, ${skipped} already HTML.`)
}

main()
  .catch(err => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
