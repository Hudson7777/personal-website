import { create } from 'zustand'

// 与 axios 实例（lib/api.ts）一致：生产用 VITE_API_URL（跨域 Railway），开发回落到 /api（Vite 代理）
const API_BASE = import.meta.env.VITE_API_URL || '/api'

export interface User {
  id: string
  email: string
  name: string
  role: 'READER' | 'ADMIN'
}

interface AuthStore {
  user: User | null
  accessToken: string | null
  refreshToken: string | null
  isLoading: boolean
  error: string | null
  isAdmin: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name: string) => Promise<void>
  logout: () => void
  setUser: (user: User | null) => void
  setAccessToken: (token: string | null) => void
  setRefreshToken: (token: string | null) => void
  refreshAccessToken: () => Promise<void>
}

const storedUser: User | null = (() => {
  try {
    const raw = localStorage.getItem('user')
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
})()

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: storedUser,
  accessToken: localStorage.getItem('accessToken'),
  refreshToken: localStorage.getItem('refreshToken'),
  isLoading: false,
  error: null,
  // 角色化后"持有 token"不再等于管理员：读者也有 token。管理员身份以 role 为准，刷新后从 localStorage 恢复。
  isAdmin: localStorage.getItem('userRole') === 'ADMIN',

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null })
    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const res = await response.json()
      if (!response.ok) throw new Error(res.message)

      const { user, accessToken, refreshToken } = res.data
      set({ user, accessToken, refreshToken, isAdmin: user.role === 'ADMIN' })
      localStorage.setItem('accessToken', accessToken)
      localStorage.setItem('refreshToken', refreshToken)
      localStorage.setItem('userRole', user.role)
      localStorage.setItem('user', JSON.stringify(user))
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Login failed' })
      throw error
    } finally {
      set({ isLoading: false })
    }
  },

  register: async (email: string, password: string, name: string) => {
    set({ isLoading: true, error: null })
    try {
      const response = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      })
      const res = await response.json()
      if (!response.ok) throw new Error(res.message)

      const { user, accessToken, refreshToken } = res.data
      set({ user, accessToken, refreshToken, isAdmin: user.role === 'ADMIN' })
      localStorage.setItem('accessToken', accessToken)
      localStorage.setItem('refreshToken', refreshToken)
      localStorage.setItem('userRole', user.role)
      localStorage.setItem('user', JSON.stringify(user))
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Registration failed' })
      throw error
    } finally {
      set({ isLoading: false })
    }
  },

  logout: () => {
    const accessToken = get().accessToken
    if (accessToken) {
      // fire-and-forget：通知后端自增 tokenVersion，吊销该用户所有已签发 token；失败不阻断本地清理
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {})
    }
    set({ user: null, accessToken: null, refreshToken: null, isAdmin: false })
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('userRole')
    localStorage.removeItem('user')
  },

  setUser: (user) => set({ user }),
  
  setAccessToken: (token) => {
    set({ accessToken: token })
    if (token) {
      localStorage.setItem('accessToken', token)
    } else {
      localStorage.removeItem('accessToken')
    }
  },

  setRefreshToken: (token) => {
    set({ refreshToken: token })
    if (token) {
      localStorage.setItem('refreshToken', token)
    } else {
      localStorage.removeItem('refreshToken')
    }
  },

  refreshAccessToken: async () => {
    const refreshToken = get().refreshToken
    if (!refreshToken) {
      get().logout()
      return
    }

    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)

      get().setAccessToken(data.data.accessToken)
    } catch (error) {
      console.error('Failed to refresh token:', error)
      get().logout()
    }
  },
}))
