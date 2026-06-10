/**
 * 一次性脚本：为 6 篇正式文章写入 /covers/ 封面路径（2026-06-10 界面优化）
 * 先备份现值到 backups/，只 UPDATE coverImage 一个字段
 */
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import prisma from '../lib/prisma'

const COVERS: Record<string, string> = {
  cmn76bdhj000113kjn6wt5xyi: '/covers/survival.jpg',    // AI时代工程师的生存法则
  cmn76be2r000313kjuf67ql58: '/covers/mentoring.jpg',   // 把AI当作应届生来教
  cmn76behj000513kjqb9u6tcl: '/covers/writing.jpg',     // Prompt Engineering的本质
  cmn76betu000713kjvc730hkg: '/covers/softskills.jpg',  // 软性技能:预期管理与模糊度治理
  cmn76bf6g000913kjhrqadmyj: '/covers/calm.jpg',        // AI时代的焦虑与应对
  cmo89zs9w0001ufpxo3q0vjpf: '/covers/investing.jpg',   // 13位投资大师的共通哲学
}

async function main() {
  const ids = Object.keys(COVERS)
  const current = await prisma.article.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, coverImage: true },
  })
  if (current.length !== ids.length) {
    throw new Error(`Expected ${ids.length} articles, found ${current.length} — aborting`)
  }

  const backupDir = join(__dirname, '../../backups')
  mkdirSync(backupDir, { recursive: true })
  const backupPath = join(backupDir, `covers-backup-${Date.now()}.json`)
  writeFileSync(backupPath, JSON.stringify(current, null, 2))
  console.log(`Backup written: ${backupPath}`)

  for (const article of current) {
    await prisma.article.update({
      where: { id: article.id },
      data: { coverImage: COVERS[article.id] },
    })
    console.log(`✓ ${article.title.slice(0, 30)} → ${COVERS[article.id]}`)
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => { console.error(e); process.exit(1) })
