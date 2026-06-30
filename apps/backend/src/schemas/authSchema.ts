import { z } from 'zod'

export const registerSchema = z.object({
  email: z.string().email().transform(e => e.toLowerCase().trim()),
  password: z.string().min(8).max(72), // bcrypt 上限 72 字节
  name: z.string().trim().min(1).max(50),
})

export type RegisterInput = z.infer<typeof registerSchema>
