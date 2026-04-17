import api from '@/lib/api'
import { Tag } from './thoughtService'

interface ApiResponse<T> { success: boolean; data: T; message: string }

class TagService {
  async getAllTags(): Promise<Tag[]> {
    const response = await api.get<ApiResponse<Tag[]>>('/tags')
    return response.data.data
  }

  async createTag(data: { name: string; color?: string }): Promise<Tag> {
    const response = await api.post<ApiResponse<Tag>>('/tags', data)
    return response.data.data
  }

  async updateTag(id: string, data: { name?: string; color?: string }): Promise<Tag> {
    const response = await api.put<ApiResponse<Tag>>(`/tags/${id}`, data)
    return response.data.data
  }

  async deleteTag(id: string): Promise<void> {
    await api.delete(`/tags/${id}`)
  }
}

export default new TagService()
