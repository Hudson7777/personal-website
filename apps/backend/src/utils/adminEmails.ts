/**
 * 管理员邮箱白名单，统一从 ADMIN_EMAILS 环境变量解析
 */
export const getAdminEmails = (): string[] =>
  (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map(email => email.trim())
    .filter(Boolean)

export const isAdminEmail = (email: string): boolean => getAdminEmails().includes(email)
