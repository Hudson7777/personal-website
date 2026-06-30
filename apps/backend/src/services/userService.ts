import bcryptjs from 'bcryptjs'
import prisma from '../lib/prisma'
import { ConflictError, getErrorCode } from '../utils/errors'

const profileSelect = {
  id: true,
  email: true,
  name: true,
  bio: true,
  avatar: true,
  role: true,
} as const

export class UserService {
  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } })
  }

  async createReader(data: { email: string; password: string; name: string }) {
    const hash = await bcryptjs.hash(data.password, 12)
    try {
      return await prisma.user.create({
        data: { email: data.email, name: data.name, password: hash, role: 'READER' },
        select: { ...profileSelect, tokenVersion: true },
      })
    } catch (error) {
      if (getErrorCode(error) === 'P2002') throw new ConflictError('Email already registered')
      throw error
    }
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
