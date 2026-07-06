// User types
export interface User {
  id: string
  email: string
  name: string
  createdAt: Date
  updatedAt: Date
}

// Article types — reflects actual API response shape
export type ArticleCategory = 'ai' | 'history' | 'investment' | 'musings'

export interface Article {
  id: string
  title: string
  excerpt?: string | null
  content: string
  category: ArticleCategory
  tags: Array<{ id: string; name: string; slug: string; color?: string | null }>
  coverImage?: string | null
  published?: boolean
  author: { id?: string; name: string; avatar?: string | null }
  createdAt: string
  updatedAt: string
  readTime?: number
  commentCount?: number
}

// Read time calculation (200 wpm, strips HTML/JSON chars)
export const computeReadTime = (content: string): number => {
  const text = content.replace(/<[^>]*>/g, '').replace(/[{}\[\]",:]/g, ' ')
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

// API response envelope（成功响应；4xx/5xx 在 axios 层抛错，不走该类型）
export interface ApiResponse<T = any> {
  success: boolean
  data: T
  message: string
  error?: string
}

// Paginated response — matches sendPaginated() in backend utils/response.ts
export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// Auth types
export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  email: string
  password: string
  name: string
}

export interface AuthResponse {
  user: User
  token: string
  refreshToken?: string
}
