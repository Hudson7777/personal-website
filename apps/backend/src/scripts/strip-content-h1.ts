/**
 * 一次性脚本：剥离正文开头与页头标题重复的 <h1>（2026-06-10 界面优化）
 * 先全量备份 content 到 backups/，打印剥离对照供人工核对，只 UPDATE content
 */
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import prisma from '../lib/prisma'

const LEADING_H1 = /^\s*<h1[^>]*>([\s\S]*?)<\/h1>\s*/

async function main() {
  const articles = await prisma.article.findMany({
    select: { id: true, title: true, content: true },
  })

  const backupDir = join(__dirname, '../../backups')
  mkdirSync(backupDir, { recursive: true })
  const backupPath = join(backupDir, `content-h1-backup-${Date.now()}.json`)
  writeFileSync(backupPath, JSON.stringify(articles, null, 2))
  console.log(`Backup written: ${backupPath}\n`)

  for (const article of articles) {
    const match = article.content.match(LEADING_H1)
    if (!match) {
      console.log(`- skip（无开头 h1）: ${article.title.slice(0, 40)}`)
      continue
    }
    const h1Text = match[1].replace(/<[^>]*>/g, '').trim()
    console.log(`✂ 标题: ${article.title}`)
    console.log(`  剥离 h1: ${h1Text}`)
    await prisma.article.update({
      where: { id: article.id },
      data: { content: article.content.slice(match[0].length) },
    })
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => { console.error(e); process.exit(1) })
