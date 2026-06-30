import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'
import { categoryBadgeClass } from '@/lib/categories'

type CommentStatus = 'VISIBLE' | 'PENDING' | 'HIDDEN' | 'SPAM'

interface AdminComment {
  id: string
  content: string
  status: CommentStatus
  createdAt: string
  author: { id: string; name: string; email: string; avatar: string | null }
  article: { id: string; title: string; category: string }
  replies?: { id: string; content: string; author: { name: string } }[]
}

const STATUS_TABS: { label: string; value: '' | CommentStatus }[] = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Visible', value: 'VISIBLE' },
  { label: 'Hidden', value: 'HIDDEN' },
  { label: 'Spam', value: 'SPAM' },
]

const statusBadgeClass = (status: CommentStatus): string => {
  switch (status) {
    case 'VISIBLE': return 'bg-green-50 text-green-700'
    case 'PENDING': return 'bg-amber-50 text-amber-700'
    case 'HIDDEN':  return 'bg-zinc-100 text-zinc-600'
    case 'SPAM':    return 'bg-red-50 text-red-700'
  }
}

export default function AdminComments() {
  const [comments,   setComments]   = useState<AdminComment[]>([])
  const [isLoading,  setIsLoading]  = useState(true)
  const [page,       setPage]       = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [status,     setStatus]     = useState<'' | CommentStatus>('')
  const toast = useToast()

  useEffect(() => {
    fetchComments(page, status)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status])

  const fetchComments = async (p: number, s: '' | CommentStatus) => {
    try {
      setIsLoading(true)
      const res = await api.get(`/admin/comments?page=${p}&limit=20${s ? `&status=${s}` : ''}`)
      setComments(res.data.data.items || [])
      setTotalPages(res.data.data.totalPages || 1)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch comments')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSetStatus = async (id: string, next: CommentStatus) => {
    try {
      await api.patch(`/admin/comments/${id}`, { status: next })
      toast.success(`Marked as ${next.toLowerCase()}`)
      fetchComments(page, status)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this comment? Replies stay under a "deleted" placeholder.')) return
    try {
      await api.delete(`/admin/comments/${id}`)
      setComments(prev => prev.filter(c => c.id !== id))
      toast.success('Comment deleted')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  const changeStatus = (s: '' | CommentStatus) => {
    setStatus(s)
    setPage(1)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1">Comments</h1>
          <p className="text-muted-foreground text-sm">Moderate and manage reader comments</p>
        </div>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.value || 'all'}
            onClick={() => changeStatus(tab.value)}
            className={`px-4 py-1.5 text-sm rounded-lg border transition-colors ${
              status === tab.value
                ? 'border-accent bg-accent/10 text-accent font-medium'
                : 'border-border bg-card text-muted-foreground hover:bg-muted'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="card-base p-4 h-20 animate-pulse" />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="card-base p-12 text-center">
          <p className="text-muted-foreground">No comments here.</p>
        </div>
      ) : (
        <>
          <div className="card-base overflow-hidden">
            <table className="w-full">
              <thead className="border-b border-border bg-muted/30">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Author</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Comment</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Article</th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                  <th className="px-5 py-3 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {comments.map(comment => (
                  <tr key={comment.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-foreground">{comment.author.name}</p>
                      <p className="text-xs text-muted-foreground">{comment.author.email}</p>
                    </td>
                    <td className="px-5 py-4 max-w-xs">
                      <p className="text-sm text-foreground line-clamp-2">{comment.content}</p>
                      {comment.replies && comment.replies.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {comment.replies.length} {comment.replies.length === 1 ? 'reply' : 'replies'}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        to={`/articles/${comment.article.id}`}
                        className="text-sm text-foreground hover:text-accent transition-colors line-clamp-1 block"
                        target="_blank"
                      >
                        {comment.article.title}
                      </Link>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        categoryBadgeClass(comment.article.category)
                      }`}>
                        {comment.article.category}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${statusBadgeClass(comment.status)}`}>
                        {comment.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1.5">
                        {comment.status !== 'VISIBLE' && (
                          <button
                            onClick={() => handleSetStatus(comment.id, 'VISIBLE')}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-green-50 text-green-700 hover:bg-green-100 transition-colors font-medium"
                          >
                            Approve
                          </button>
                        )}
                        {comment.status !== 'HIDDEN' && (
                          <button
                            onClick={() => handleSetStatus(comment.id, 'HIDDEN')}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-zinc-100 text-zinc-600 hover:bg-zinc-200 transition-colors font-medium"
                          >
                            Hide
                          </button>
                        )}
                        {comment.status !== 'SPAM' && (
                          <button
                            onClick={() => handleSetStatus(comment.id, 'SPAM')}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors font-medium"
                          >
                            Spam
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(comment.id)}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 transition-colors font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-6">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-4 py-2 text-sm rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors"
              >
                ← Prev
              </button>
              <span className="px-4 py-2 text-sm text-muted-foreground">
                Page {page} / {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-4 py-2 text-sm rounded-lg border border-border bg-card hover:bg-muted disabled:opacity-40 transition-colors"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
