import api from '@/lib/api'

export interface Photo {
  id: string
  albumId: string
  url: string
  title?: string | null
  caption?: string | null
  width?: number | null
  height?: number | null
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface PreviewPhoto {
  id: string
  url: string
  width?: number | null
  height?: number | null
}

export interface Album {
  id: string
  title: string
  subtitle?: string | null
  location: string
  description?: string | null
  coverImage?: string | null
  date: string
  published: boolean
  sortOrder: number
  photoCount?: number
  previewPhotos?: PreviewPhoto[]
  photos?: Photo[]
  createdAt: string
  updatedAt: string
}

interface ApiResponse<T> {
  success: boolean
  data: T
  message: string
}

class AlbumService {
  async getAlbums(): Promise<Album[]> {
    const response = await api.get<ApiResponse<Album[]>>('/albums')
    return response.data.data
  }

  async getAlbumById(id: string): Promise<Album> {
    const response = await api.get<ApiResponse<Album>>(`/albums/${id}`)
    return response.data.data
  }

  async getAdminAlbums(): Promise<Album[]> {
    const response = await api.get<ApiResponse<Album[]>>('/admin/albums')
    return response.data.data
  }

  async getAdminAlbumById(id: string): Promise<Album> {
    const response = await api.get<ApiResponse<Album>>(`/admin/albums/${id}`)
    return response.data.data
  }

  async createAlbum(data: Partial<Album>): Promise<Album> {
    const response = await api.post<ApiResponse<Album>>('/albums', data)
    return response.data.data
  }

  async updateAlbum(id: string, data: Partial<Album>): Promise<Album> {
    const response = await api.put<ApiResponse<Album>>(`/albums/${id}`, data)
    return response.data.data
  }

  async deleteAlbum(id: string): Promise<void> {
    await api.delete(`/albums/${id}`)
  }

  async uploadPhotos(albumId: string, files: File[], onProgress?: (pct: number) => void): Promise<Photo[]> {
    const formData = new FormData()
    files.forEach(f => formData.append('photos', f))
    const response = await api.post<ApiResponse<Photo[]>>(`/albums/${albumId}/photos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100))
      },
    })
    return response.data.data
  }

  async updatePhoto(albumId: string, photoId: string, data: { title?: string; caption?: string }): Promise<Photo> {
    const response = await api.put<ApiResponse<Photo>>(`/albums/${albumId}/photos/${photoId}`, data)
    return response.data.data
  }

  async deletePhoto(albumId: string, photoId: string): Promise<void> {
    await api.delete(`/albums/${albumId}/photos/${photoId}`)
  }

  async reorderPhotos(albumId: string, photos: Array<{ id: string; sortOrder: number }>): Promise<void> {
    await api.put(`/albums/${albumId}/photos/reorder`, { photos })
  }

  async setCover(albumId: string, photoUrl: string): Promise<void> {
    await api.put(`/albums/${albumId}/cover`, { photoUrl })
  }
}

export default new AlbumService()
