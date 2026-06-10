import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

interface AlbumRow {
  id: string
  title: string
  subtitle?: string | null
  location: string
  date: string
  published: boolean
  photoCount: number
  previewPhotos: Array<{ id: string; url: string }>
  createdAt: string
}

export default function AdminPhotography() {
  const [albums, setAlbums] = useState<AlbumRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const toast = useToast()

  useEffect(() => { fetchAlbums() }, [])

  const fetchAlbums = async () => {
    try {
      setIsLoading(true)
      const res = await api.get('/admin/albums')
      setAlbums(res.data.data || [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch albums')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (pendingId) return
    if (!confirm('确认删除这个相册？相册内所有照片将一并删除。')) return
    try {
      setPendingId(id)
      await api.delete(`/albums/${id}`)
      setAlbums(prev => prev.filter(a => a.id !== id))
      toast.success('相册已删除')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete album')
    } finally {
      setPendingId(null)
    }
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Photography</h1>
          <p className="text-sm text-muted-foreground mt-1">{albums.length} 个相册</p>
        </div>
        <Link
          to="/admin/photography/new"
          className="px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
        >
          + 新建相册
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="animate-pulse h-16 bg-muted rounded-lg" />
          ))}
        </div>
      ) : albums.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>还没有相册</p>
          <Link to="/admin/photography/new" className="text-accent text-sm mt-2 block hover:underline">
            创建第一个相册
          </Link>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {albums.map((album, idx) => (
            <div
              key={album.id}
              className={cn(
                'flex items-center gap-4 px-4 py-3 bg-card',
                idx < albums.length - 1 && 'border-b border-border'
              )}
            >
              {/* Thumbnail */}
              <div className="w-12 h-10 rounded flex-shrink-0 overflow-hidden bg-muted">
                {album.previewPhotos?.[0] ? (
                  <img src={album.previewPhotos[0].url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">无</div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground text-sm">{album.title}</span>
                  {album.subtitle && (
                    <span className="text-xs text-muted-foreground">{album.subtitle}</span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {album.location} · {formatDate(album.date)} · {album.photoCount} 张
                </div>
              </div>

              {/* Status badge */}
              <span className={cn(
                'text-xs px-2 py-0.5 rounded-full font-medium',
                album.published
                  ? 'bg-accent/10 text-accent'
                  : 'bg-yellow-50 text-yellow-700'
              )}>
                {album.published ? '已发布' : '草稿'}
              </span>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <Link
                  to={`/admin/photography/${album.id}/edit`}
                  className="text-xs px-3 py-1.5 border border-border rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  编辑
                </Link>
                <Link
                  to={`/admin/photography/${album.id}/photos`}
                  className="text-xs px-3 py-1.5 border border-border rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  管理照片
                </Link>
                <button
                  onClick={() => handleDelete(album.id)}
                  className="text-xs px-3 py-1.5 border border-red-200 rounded text-red-500 hover:bg-red-50 transition-colors"
                >
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
