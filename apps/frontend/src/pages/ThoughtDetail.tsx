import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import thoughtService, { Thought } from '@/services/thoughtService'
import Container from '@/components/Container'
import SEO from '@/components/SEO'
import DOMPurify from 'dompurify'

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function renderContent(content: string): string {
  // content may be TipTap JSON or HTML string
  try {
    const parsed = JSON.parse(content)
    // If it's TipTap JSON, extract text nodes as simple HTML
    // For now return as-is if it's not a string we can render
    if (parsed && typeof parsed === 'object') {
      // TipTap JSON — we don't have the editor here, render as plain text
      const extractText = (node: any): string => {
        if (node.type === 'text') return node.text || ''
        if (node.type === 'hardBreak') return '<br>'
        if (node.type === 'paragraph') return `<p>${(node.content || []).map(extractText).join('')}</p>`
        if (node.type === 'bulletList') return `<ul>${(node.content || []).map(extractText).join('')}</ul>`
        if (node.type === 'listItem') return `<li>${(node.content || []).map(extractText).join('')}</li>`
        if (node.type === 'blockquote') return `<blockquote>${(node.content || []).map(extractText).join('')}</blockquote>`
        if (node.marks?.some((m: any) => m.type === 'bold')) return `<strong>${node.text || ''}</strong>`
        if (node.content) return (node.content || []).map(extractText).join('')
        return node.text || ''
      }
      return (parsed.content || []).map(extractText).join('')
    }
  } catch {
    // not JSON, treat as HTML
  }
  return content
}

export default function ThoughtDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [thought, setThought] = useState<Thought | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    thoughtService.getThoughtById(id)
      .then(setThought)
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setIsLoading(false))
  }, [id])

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/thoughts')
  }

  if (isLoading) {
    return (
      <Container>
        <div className="py-16 animate-pulse space-y-4 max-w-2xl mx-auto">
          <div className="h-6 w-48 bg-muted rounded" />
          <div className="h-4 w-full bg-muted rounded" />
          <div className="h-4 w-3/4 bg-muted rounded" />
        </div>
      </Container>
    )
  }

  if (error || !thought) {
    return (
      <Container>
        <div className="py-24 text-center text-muted-foreground">
          <p>随想不存在或已被删除</p>
          <button onClick={handleBack} className="mt-4 text-accent text-sm hover:underline">← 返回</button>
        </div>
      </Container>
    )
  }

  const html = DOMPurify.sanitize(renderContent(thought.content))

  return (
    <div>
      <SEO
        title={thought.title || '随想'}
        description={thought.excerpt || ''}
        url={`/thoughts/${thought.id}`}
        type="article"
      />
      <Container>
        <div className="py-12 max-w-2xl mx-auto">
          {/* Back */}
          <button
            onClick={handleBack}
            className="text-sm text-muted-foreground hover:text-foreground mb-8 flex items-center gap-1 transition-colors"
          >
            ← Thoughts
          </button>

          {/* Header */}
          <div className="mb-8">
            {thought.title && (
              <h1 className="text-2xl font-bold text-foreground mb-3">{thought.title}</h1>
            )}
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{formatDate(thought.createdAt)}</span>
              {thought.tags.length > 0 && (
                <>
                  <span>·</span>
                  <div className="flex gap-1.5">
                    {thought.tags.map(tag => (
                      <span
                        key={tag.id}
                        className="px-2 py-0.5 rounded-full bg-muted"
                        style={tag.color ? { backgroundColor: tag.color + '20', color: tag.color } : undefined}
                      >
                        #{tag.name}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Content */}
          <div
            className="prose prose-sm max-w-none text-foreground/90 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      </Container>
    </div>
  )
}
