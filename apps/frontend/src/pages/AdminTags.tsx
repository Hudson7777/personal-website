import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

interface Tag {
  id: string
  name: string
  slug: string
  color?: string | null
  articleCount: number
  thoughtCount: number
}

const PRESET_COLORS = ['#8BA888', '#6AA8C6', '#D49A6A', '#B8A8D8', '#9DC49D', '#E2B48A', '#8FBFD9', '#C4DCC4']

export default function AdminTags() {
  const [tags, setTags] = useState<Tag[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('')
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState('')
  const toast = useToast()

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetchTags() }, [])

  const fetchTags = async () => {
    try {
      const res = await api.get('/tags')
      setTags(res.data.data || [])
    } catch (err) {
      toast.error('Failed to load tags')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreate = async () => {
    if (!newName.trim()) return
    try {
      const res = await api.post('/tags', { name: newName.trim(), color: newColor || null })
      setTags(prev => [...prev, { ...res.data.data, articleCount: 0, thoughtCount: 0 }])
      setNewName('')
      setNewColor('')
      toast.success(`标签 "${newName}" 已创建`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create tag')
    }
  }

  const handleStartEdit = (tag: Tag) => {
    setEditingId(tag.id)
    setEditName(tag.name)
    setEditColor(tag.color || '')
  }

  const handleSaveEdit = async (id: string) => {
    try {
      const res = await api.put(`/tags/${id}`, { name: editName, color: editColor || null })
      setTags(prev => prev.map(t => t.id === id ? { ...t, ...res.data.data } : t))
      setEditingId(null)
      toast.success('标签已更新')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update tag')
    }
  }

  const handleDelete = async (tag: Tag) => {
    const usageText = [
      tag.articleCount > 0 && `${tag.articleCount} 篇文章`,
      tag.thoughtCount > 0 && `${tag.thoughtCount} 条随想`,
    ].filter(Boolean).join('和')
    const msg = usageText
      ? `标签 "${tag.name}" 被 ${usageText} 使用，确认删除？`
      : `确认删除标签 "${tag.name}"？`
    if (!confirm(msg)) return
    try {
      await api.delete(`/tags/${tag.id}`)
      setTags(prev => prev.filter(t => t.id !== tag.id))
      toast.success('标签已删除')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete tag')
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Tags</h1>
        <p className="text-sm text-muted-foreground mt-1">管理全局标签池，文章和随想共用</p>
      </div>

      {/* Create new tag */}
      <div className="border border-border rounded-lg p-4 mb-6 bg-card">
        <h2 className="text-sm font-medium text-foreground mb-3">新建标签</h2>
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <label className="block text-xs text-muted-foreground mb-1">标签名</label>
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleCreate() }}
              placeholder="如 AI、职场、读书..."
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-xs text-muted-foreground mb-1">颜色（可选）</label>
            <div className="flex gap-1">
              {PRESET_COLORS.map(color => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewColor(color)}
                  className={cn('w-6 h-6 rounded-full border-2 transition-all', newColor === color ? 'border-foreground scale-110' : 'border-transparent')}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <button
            onClick={handleCreate}
            className="px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
          >
            创建
          </button>
        </div>
        {newColor && (
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs text-muted-foreground">预览：</span>
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ backgroundColor: newColor + '20', color: newColor }}
            >
              #{newName || '标签名'}
            </span>
          </div>
        )}
      </div>

      {/* Tag list */}
      {isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />)}</div>
      ) : tags.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">还没有标签</div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {tags.map((tag, idx) => (
            <div
              key={tag.id}
              className={cn('flex items-center gap-4 px-4 py-3 bg-card', idx < tags.length - 1 && 'border-b border-border')}
            >
              {editingId === tag.id ? (
                // Edit mode
                <>
                  <input
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveEdit(tag.id) }}
                    className="flex-1 px-2 py-1 border border-accent rounded text-sm focus:outline-none"
                    autoFocus
                  />
                  <div className="flex gap-1">
                    {PRESET_COLORS.map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setEditColor(color)}
                        className={cn('w-5 h-5 rounded-full border-2 transition-all', editColor === color ? 'border-foreground' : 'border-transparent')}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <button onClick={() => handleSaveEdit(tag.id)} className="text-xs px-3 py-1 bg-accent text-white rounded transition-colors">保存</button>
                  <button onClick={() => setEditingId(null)} className="text-xs px-3 py-1 border border-border rounded text-muted-foreground hover:bg-muted transition-colors">取消</button>
                </>
              ) : (
                // View mode
                <>
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {tag.color && <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: tag.color }} />}
                    <span
                      className="text-sm font-medium px-2 py-0.5 rounded-full"
                      style={tag.color ? { backgroundColor: tag.color + '20', color: tag.color } : { background: '#EEF3EE', color: '#6B7D6C' }}
                    >
                      #{tag.name}
                    </span>
                    <span className="text-xs text-muted-foreground">/{tag.slug}</span>
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground flex-shrink-0">
                    <span>{tag.articleCount} 文章</span>
                    <span>{tag.thoughtCount} 随想</span>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button onClick={() => handleStartEdit(tag)} className="text-xs px-2 py-1 border border-border rounded text-muted-foreground hover:bg-muted transition-colors">编辑</button>
                    <button onClick={() => handleDelete(tag)} className="text-xs px-2 py-1 border border-red-200 rounded text-red-500 hover:bg-red-50 transition-colors">删除</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
