import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcryptjs from 'bcryptjs'

const prisma = new PrismaClient()

/**
 * 重置已存在管理员账号的密码哈希。
 * init-admin 对已存在用户会跳过、不更新密码；轮换密码必须用本脚本。
 * 从 env 读取 ADMIN_PASSWORD（绝不硬编码），更新所有 ADMIN_EMAILS 中已存在用户的哈希。
 */
async function resetAdmin() {
  const adminPassword = process.env.ADMIN_PASSWORD
  if (!adminPassword) {
    console.error('❌ ADMIN_PASSWORD environment variable is required')
    process.exit(1)
  }

  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(e => e.trim())
    .filter(Boolean)
  if (adminEmails.length === 0) {
    console.error('❌ ADMIN_EMAILS environment variable is required')
    process.exit(1)
  }

  const hash = await bcryptjs.hash(adminPassword, 12)
  const result = await prisma.user.updateMany({
    where: { email: { in: adminEmails } },
    data: { password: hash },
  })
  console.log(`✅ Reset password hash for ${result.count} existing admin user(s)`)

  // 验证新密码可用、旧哈希已被替换
  for (const email of adminEmails) {
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      console.log(`   ${email}: (not in DB, skipped)`)
      continue
    }
    const ok = await bcryptjs.compare(adminPassword, user.password)
    console.log(`   ${email}: ${ok ? 'new password verified ✓' : 'MISMATCH ✗'}`)
  }

  await prisma.$disconnect()
}

resetAdmin().catch(async (e) => {
  console.error('❌ Error resetting admin password:', e)
  await prisma.$disconnect()
  process.exit(1)
})
