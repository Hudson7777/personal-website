import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'

interface PhotoItem {
  id: string
  url: string
  title: string
  caption: string
  sortOrder: number
  uploading?: boolean
  uploadProgress?: number
}

// 后端返回的照片形状（子集）
interface ApiPhoto {
  id: string
  url: string
  title?: string | null
  caption?: string | null
  sortOrder: number
}

interface SortablePhotoProps {
  photo: PhotoItem
  isCover: boolean
  onDelete: (id: string) => void
  onUpdate: (id: string, field: 'title' | 'caption', value: string) => void
  onSetCover: (url: string) => void
}

function SortablePhoto({ photo, isCover, onDelete, onUpdate, onSetCover }: SortablePhotoProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  if (photo.uploading) {
    return (
      <div className="border border-border rounded-lg overflow-hidden bg-card">
        <div className="bg-muted aspect-[4/3] flex flex-col items-center justify-center gap-2 p-4">
          <div className="w-full bg-border rounded-full h-1.5">
            <div
              className="bg-accent h-1.5 rounded-full transition-all"
              style={{ width: `${photo.uploadProgress || 0}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">上传中 {photo.uploadProgress || 0}%</span>
        </div>
        <div className="p-2">
          <div className="h-3 bg-muted rounded w-2/3" />
        </div>
      </div>
    )
  }

  return (
    <div ref={setNodeRef} style={style} className="border border-border rounded-lg overflow-hidden bg-card">
      {/* Image */}
      <div className="relative aspect-[4/3] bg-muted overflow-hidden">
        <img src={photo.url} alt="" className="w-full h-full object-cover" />
        {/* Drag handle */}
        <div
          {...attributes}
          {...listeners}
          className="absolute top-2 left-2 bg-black/40 text-white rounded px-1.5 py-0.5 text-xs cursor-grab active:cursor-grabbing select-none"
        >
          ⠿
        </div>
        {/* Delete button */}
        <button
          onClick={() => onDelete(photo.id)}
          className="absolute top-2 right-2 w-6 h-6 bg-black/40 hover:bg-red-500/80 text-white rounded flex items-center justify-center text-xs transition-colors"
        >
          ✕
        </button>
        {/* Cover indicator */}
        {isCover && (
          <div className="absolute bottom-2 left-2 bg-accent text-white text-xs px-2 py-0.5 rounded">
            封面
          </div>
        )}
      </div>
      {/* Inputs */}
      <div className="p-2 space-y-1">
        <input
          value={photo.title}
          onChange={e => onUpdate(photo.id, 'title', e.target.value)}
          onBlur={e => onUpdate(photo.id, 'title', e.target.value)}
          placeholder="添加标题..."
          className="w-full text-xs border-none bg-transparent focus:outline-none text-foreground placeholder:text-muted-foreground/50"
        />
        <input
          value={photo.caption}
          onChange={e => onUpdate(photo.id, 'caption', e.target.value)}
          onBlur={e => onUpdate(photo.id, 'caption', e.target.value)}
          placeholder="添加描述..."
          className="w-full text-xs border-none bg-transparent focus:outline-none text-muted-foreground placeholder:text-muted-foreground/50"
        />
        {!isCover && (
          <button
            onClick={() => onSetCover(photo.url)}
            className="text-xs text-accent hover:underline"
          >
            设为封面
          </button>
        )}
      </div>
    </div>
  )
}

export default function AdminAlbumPhotos() {
  const { id: albumId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()

  const [albumTitle, setAlbumTitle] = useState('')
  const [photos, setPhotos] = useState<PhotoItem[]>([])
  const [coverImage, setCoverImageState] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  useEffect(() => {
    if (!albumId) return
    api.get(`/admin/albums/${albumId}`)
      .then(res => {
        const album = res.data.data
        setAlbumTitle(album.title || '')
        setCoverImageState(album.coverImage || null)
        setPhotos((album.photos || []).map((p: ApiPhoto) => ({
          id: p.id,
          url: p.url,
          title: p.title || '',
          caption: p.caption || '',
          sortOrder: p.sortOrder,
        })))
      })
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load album'))
      .finally(() => setIsLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId])

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (!albumId || acceptedFiles.length === 0) return

    // Create uploading placeholders
    const placeholders: PhotoItem[] = acceptedFiles.map((_, i) => ({
      id: `uploading-${Date.now()}-${i}`,
      url: '',
      title: '',
      caption: '',
      sortOrder: photos.length + i,
      uploading: true,
      uploadProgress: 0,
    }))
    setPhotos(prev => [...prev, ...placeholders])

    try {
      const formData = new FormData()
      acceptedFiles.forEach(f => formData.append('photos', f))

      const res = await api.post(`/albums/${albumId}/photos`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (!e.total) return
          const pct = Math.round((e.loaded / e.total) * 100)
          setPhotos(prev => prev.map(p =>
            p.uploading ? { ...p, uploadProgress: pct } : p
          ))
        },
      })

      const newPhotos: PhotoItem[] = res.data.data.map((p: ApiPhoto) => ({
        id: p.id,
        url: p.url,
        title: p.title || '',
        caption: p.caption || '',
        sortOrder: p.sortOrder,
      }))

      // Replace placeholders with real photos
      setPhotos(prev => [
        ...prev.filter(p => !p.uploading),
        ...newPhotos,
      ])
      toast.success(`${newPhotos.length} 张照片已上传`)
    } catch (err) {
      setPhotos(prev => prev.filter(p => !p.uploading))
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId, photos.length])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxSize: 10 * 1024 * 1024,
  })

  const handleDelete = async (photoId: string) => {
    if (!albumId || !confirm('确认删除这张照片？')) return
    try {
      await api.delete(`/albums/${albumId}/photos/${photoId}`)
      setPhotos(prev => prev.filter(p => p.id !== photoId))
      toast.success('照片已删除')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete photo')
    }
  }

  const handleUpdate = async (photoId: string, field: 'title' | 'caption', value: string) => {
    if (!albumId) return
    try {
      await api.put(`/albums/${albumId}/photos/${photoId}`, { [field]: value })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update photo')
    }
  }

  const handleSetCover = async (photoUrl: string) => {
    if (!albumId) return
    try {
      await api.put(`/albums/${albumId}/cover`, { photoUrl })
      setCoverImageState(photoUrl)
      toast.success('封面已更新')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to set cover')
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id || !albumId) return

    const oldIndex = photos.findIndex(p => p.id === active.id)
    const newIndex = photos.findIndex(p => p.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    // Reorder locally
    const reordered = [...photos]
    const [moved] = reordered.splice(oldIndex, 1)
    reordered.splice(newIndex, 0, moved)
    const updated = reordered.map((p, i) => ({ ...p, sortOrder: i }))
    setPhotos(updated)

    // Persist to API
    try {
      await api.put(`/albums/${albumId}/photos/reorder`, {
        photos: updated.map(p => ({ id: p.id, sortOrder: p.sortOrder }))
      })
    } catch (err) {
      toast.error('排序保存失败')
    }
  }

  if (isLoading) {
    return <div className="animate-pulse space-y-4"><div className="h-8 w-48 bg-muted rounded" /><div className="h-32 bg-muted rounded" /></div>
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/admin/photography')} className="text-muted-foreground hover:text-foreground text-sm">
          ← 返回
        </button>
        <h1 className="text-2xl font-bold text-foreground">
          管理照片 · <span className="text-accent">{albumTitle}</span>
        </h1>
        <span className="text-sm text-muted-foreground ml-auto">{photos.filter(p => !p.uploading).length} 张</span>
      </div>

      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-8 text-center mb-6 cursor-pointer transition-colors ${
          isDragActive ? 'border-accent bg-accent/5' : 'border-border hover:border-accent/50 hover:bg-muted/50'
        }`}
      >
        <input {...getInputProps()} />
        <div className="text-3xl mb-2 text-muted-foreground">↑</div>
        <p className="text-sm font-medium text-foreground">
          {isDragActive ? '放开以上传' : '拖拽照片到这里，或点击选择'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">支持 JPG、PNG、WEBP，单张最大 10MB，可多选批量上传</p>
      </div>

      {/* Photo grid */}
      {photos.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={photos.map(p => p.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-3 gap-4">
              {photos.map(photo => (
                <SortablePhoto
                  key={photo.id}
                  photo={photo}
                  isCover={coverImage === photo.url}
                  onDelete={handleDelete}
                  onUpdate={handleUpdate}
                  onSetCover={handleSetCover}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {photos.length === 0 && (
        <div className="text-center py-12 text-muted-foreground text-sm">
          还没有照片，上传第一张吧
        </div>
      )}

      <p className="text-xs text-muted-foreground text-center mt-6">
        拖拽照片卡片可调整顺序 · 第一张照片自动设为封面
      </p>
    </div>
  )
}
