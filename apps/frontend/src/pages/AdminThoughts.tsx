import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

interface ThoughtRow {
  id: string
  title?: string | null
  content: string
  excerpt?: string | null
  published: boolean
  tags: Array<{ id: string; name: string; color?: string | null }>
  createdAt: string
}

function getDisplayTitle(thought: ThoughtRow): string {
  if (thought.title) return thought.title
  // Strip markup and take first 40 chars
  const text = thought.content
    .replace(/<[^>]*>/g, '')
    .replace(/[{}\[\]",:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.slice(0, 40) + (text.length > 40 ? '...' : '')
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

export default function AdminThoughts() {
  const [thoughts, setThoughts] = useState<ThoughtRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const toast = useToast()

  useEffect(() => { fetchThoughts() }, [])

  const fetchThoughts = async () => {
    try {
      setIsLoading(true)
      const res = await api.get('/thoughts?limit=100')
      setThoughts(res.data.data.items || [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch thoughts')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (pendingId) return
    if (!confirm('确认删除这条随想？')) return
    try {
      setPendingId(id)
      await api.delete(`/thoughts/${id}`)
      setThoughts(prev => prev.filter(t => t.id !== id))
      toast.success('随想已删除')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setPendingId(null)
    }
  }

  const handleTogglePublish = async (id: string, published: boolean) => {
    if (pendingId) return
    try {
      setPendingId(id)
      await api.put(`/thoughts/${id}`, { published: !published })
      setThoughts(prev => prev.map(t => t.id === id ? { ...t, published: !published } : t))
      toast.success(published ? '已取消发布' : '已发布')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update')
    } finally {
      setPendingId(null)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Thoughts</h1>
          <p className="text-sm text-muted-foreground mt-1">{thoughts.length} 条随想</p>
        </div>
        <Link
          to="/admin/thoughts/new"
          className="px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent/90 transition-colors"
        >
          + 新建随想
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="animate-pulse h-14 bg-muted rounded-lg" />)}
        </div>
      ) : thoughts.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>还没有随想</p>
          <Link to="/admin/thoughts/new" className="text-accent text-sm mt-2 block hover:underline">写第一条</Link>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {thoughts.map((thought, idx) => (
            <div
              key={thought.id}
              className={cn('flex items-center gap-4 px-4 py-3 bg-card', idx < thoughts.length - 1 && 'border-b border-border')}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{getDisplayTitle(thought)}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-muted-foreground">{formatDate(thought.createdAt)}</span>
                  {thought.tags.slice(0, 3).map(tag => (
                    <span
                      key={tag.id}
                      className="text-xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
                      style={tag.color ? { backgroundColor: tag.color + '20', color: tag.color } : undefined}
                    >
                      #{tag.name}
                    </span>
                  ))}
                </div>
              </div>
              <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0',
                thought.published ? 'bg-accent/10 text-accent' : 'bg-yellow-50 text-yellow-700'
              )}>
                {thought.published ? '已发布' : '草稿'}
              </span>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleTogglePublish(thought.id, thought.published)}
                  className="text-xs px-2 py-1 border border-border rounded text-muted-foreground hover:bg-muted transition-colors"
                >
                  {thought.published ? '取消发布' : '发布'}
                </button>
                <Link
                  to={`/admin/thoughts/${thought.id}/edit`}
                  className="text-xs px-2 py-1 border border-border rounded text-muted-foreground hover:bg-muted transition-colors"
                >
                  编辑
                </Link>
                <button
                  onClick={() => handleDelete(thought.id)}
                  className="text-xs px-2 py-1 border border-red-200 rounded text-red-500 hover:bg-red-50 transition-colors"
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
