import { useState } from 'react'
import { useAuthStore } from '@/stores/auth'
import Button from './Button'
import { Link, useLocation } from 'react-router-dom'

interface CommentFormProps {
  onSubmit: (content: string) => Promise<void>
  isLoading?: boolean
  replyingTo?: { id: string; author: string }
  onCancelReply?: () => void
}

export default function CommentForm({
  onSubmit,
  isLoading = false,
  replyingTo,
  onCancelReply,
}: CommentFormProps) {
  const { accessToken } = useAuthStore()
  const location = useLocation()
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const busy = isLoading || isSubmitting

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')

    if (!content.trim()) {
      setError('Comment cannot be empty')
      return
    }

    try {
      setIsSubmitting(true)
      await onSubmit(content)
      setContent('')
      onCancelReply?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!accessToken) {
    const redirect = encodeURIComponent(location.pathname)
    return (
      <div className="card-base p-6 text-center">
        <p className="text-muted-foreground mb-4">
          Sign in to join the conversation
        </p>
        <div className="flex gap-3 justify-center">
          <Link to={`/login?redirect=${redirect}`}>
            <Button>Sign In</Button>
          </Link>
          <Link to={`/register?redirect=${redirect}`}>
            <Button variant="secondary">Register</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="card-base p-6">
      {replyingTo && (
        <div className="mb-4 p-3 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-between">
          <p className="text-sm text-foreground">
            Replying to <span className="font-medium">@{replyingTo.author}</span>
          </p>
          <button
            type="button"
            onClick={onCancelReply}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      <div className="mb-4">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your thoughts..."
          className="w-full px-4 py-3 rounded-lg border border-border bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent resize-none"
          rows={4}
          disabled={busy}
        />
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 text-sm">
          {error}
        </div>
      )}

      <div className="flex gap-2 justify-end">
        {replyingTo && (
          <Button
            type="button"
            variant="secondary"
            onClick={onCancelReply}
            disabled={busy}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={busy || !content.trim()}>
          {busy ? 'Posting...' : 'Post Comment'}
        </Button>
      </div>
    </form>
  )
}
