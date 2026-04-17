import api from '@/lib/api'

export interface Tag {
  id: string
  name: string
  slug: string
  color?: string | null
  articleCount?: number
  thoughtCount?: number
}

export interface Thought {
  id: string
  content: string
  title?: string | null
  excerpt?: string | null
  published: boolean
  tags: Tag[]
  author: { id: string; name: string; avatar?: string | null }
  createdAt: string
  updatedAt: string
}

interface ApiResponse<T> { success: boolean; data: T; message: string }
interface PaginatedData<T> { items: T[]; total: number; page: number; limit: number; totalPages: number }

class ThoughtService {
  async getThoughts(params?: { tagSlug?: string; page?: number; limit?: number }): Promise<{ items: Thought[]; total: number }> {
    const response = await api.get<ApiResponse<PaginatedData<Thought>>>('/thoughts', { params: { published: true, ...params } })
    const { items, total } = response.data.data
    return { items, total }
  }

  async getThoughtById(id: string): Promise<Thought> {
    const response = await api.get<ApiResponse<Thought>>(`/thoughts/${id}`)
    return response.data.data
  }

  async createThought(data: Partial<Thought> & { tagIds?: string[] }): Promise<Thought> {
    const response = await api.post<ApiResponse<Thought>>('/thoughts', data)
    return response.data.data
  }

  async updateThought(id: string, data: Partial<Thought> & { tagIds?: string[] }): Promise<Thought> {
    const response = await api.put<ApiResponse<Thought>>(`/thoughts/${id}`, data)
    return response.data.data
  }

  async deleteThought(id: string): Promise<void> {
    await api.delete(`/thoughts/${id}`)
  }

  async getAdminThoughts(): Promise<Thought[]> {
    const response = await api.get<ApiResponse<PaginatedData<Thought>>>('/thoughts', { params: { limit: 100 } })
    return response.data.data.items
  }
}

export default new ThoughtService()
