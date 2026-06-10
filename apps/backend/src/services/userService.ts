import prisma from '../lib/prisma'

const profileSelect = {
  id: true,
  email: true,
  name: true,
  bio: true,
  avatar: true,
} as const

export class UserService {
  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } })
  }

  async getProfile(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { ...profileSelect, createdAt: true },
    })
  }

  async updateProfile(userId: string, data: { name?: string; bio?: string; avatar?: string }) {
    return prisma.user.update({
      where: { id: userId },
      data,
      select: profileSelect,
    })
  }
}

export const userService = new UserService()
