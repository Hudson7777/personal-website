import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { getAdminEmails } from '../utils/adminEmails'

const prisma = new PrismaClient()

/**
 * 角色回填：把 ADMIN_EMAILS 中的现有用户置为 role=ADMIN + emailVerified=true。
 * 在 user_role_tokenversion 迁移之后运行一次。其余用户保持迁移默认值 role=READER。
 */
async function backfillAdminRole() {
  const adminEmails = getAdminEmails()
  if (adminEmails.length === 0) {
    console.error('❌ ADMIN_EMAILS environment variable is required')
    process.exit(1)
  }

  const result = await prisma.user.updateMany({
    where: { email: { in: adminEmails } },
    data: { role: 'ADMIN', emailVerified: true },
  })
  console.log(`✅ Promoted ${result.count} user(s) to ADMIN`)

  for (const email of adminEmails) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { email: true, role: true, emailVerified: true },
    })
    if (!user) {
      console.log(`   ${email}: (not in DB, skipped)`)
      continue
    }
    console.log(`   ${email}: role=${user.role} emailVerified=${user.emailVerified}`)
  }

  await prisma.$disconnect()
}

backfillAdminRole().catch(async (e) => {
  console.error('❌ Error backfilling admin role:', e)
  await prisma.$disconnect()
  process.exit(1)
})
