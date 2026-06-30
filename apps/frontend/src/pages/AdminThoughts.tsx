import { Link } from 'react-router-dom'
import AdminListTable, { AdminListColumn } from '@/components/AdminListTable'
import { useAdminList } from '@/hooks/useAdminList'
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
    .replace(/[{}[\]",:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.slice(0, 40) + (text.length > 40 ? '...' : '')
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

const columns: AdminListColumn<ThoughtRow>[] = [
  {
    cell: thought => (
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
    ),
  },
  {
    cell: thought => (
      <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0',
        thought.published ? 'bg-accent/10 text-accent' : 'bg-yellow-50 text-yellow-700'
      )}>
        {thought.published ? '已发布' : '草稿'}
      </span>
    ),
  },
]

export default function AdminThoughts() {
  const { items: thoughts, isLoading, handleDelete, handleTogglePublish } = useAdminList<ThoughtRow>({
    listEndpoint: '/thoughts?limit=100',
    itemEndpoint: '/thoughts',
    getItems: data => (data as { data: { items: ThoughtRow[] } }).data.items || [],
    fetchErrorMessage: 'Failed to fetch thoughts',
    delete: {
      confirmMessage: '确认删除这条随想？',
      successMessage: '随想已删除',
      errorMessage: 'Failed to delete',
    },
    togglePublish: {
      successMessage: published => (published ? '已取消发布' : '已发布'),
      errorMessage: 'Failed to update',
    },
  })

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

      <AdminListTable
        variant="list"
        items={thoughts}
        isLoading={isLoading}
        columns={columns}
        emptyState={
          <div className="text-center py-16 text-muted-foreground">
            <p>还没有随想</p>
            <Link to="/admin/thoughts/new" className="text-accent text-sm mt-2 block hover:underline">写第一条</Link>
          </div>
        }
        actions={thought => (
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
        )}
      />
    </div>
  )
}
