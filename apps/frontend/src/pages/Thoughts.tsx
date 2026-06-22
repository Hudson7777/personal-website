import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useThoughts } from '@/hooks/useThoughts'
import { useTags } from '@/hooks/useTags'
import { Thought } from '@/services/thoughtService'
import Container from '@/components/Container'
import Section from '@/components/Section'
import SEO from '@/components/SEO'
import { cn } from '@/lib/utils'

function groupByYear(thoughts: Thought[]): Record<string, Thought[]> {
  const acc = thoughts.reduce((acc, thought) => {
    const year = new Date(thought.createdAt).getFullYear().toString()
    if (!acc[year]) acc[year] = []
    acc[year].push(thought)
    return acc
  }, {} as Record<string, Thought[]>)

  Object.keys(acc).forEach(year => {
    acc[year].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  })

  return acc
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

function getThoughtTags(thought: Thought) {
  return thought.tags
}

export default function Thoughts() {
  const [activeTagSlug, setActiveTagSlug] = useState<string | null>(null)
  const { thoughts, isLoading } = useThoughts(activeTagSlug || undefined)
  const { tags } = useTags()

  const grouped = useMemo(() => groupByYear(thoughts), [thoughts])
  const years = Object.keys(grouped).sort((a, b) => Number(b) - Number(a))

  return (
    <div>
      <SEO
        title="Thoughts"
        description="杂谈杂想，随笔记录。"
        url="/thoughts"
        type="website"
      />

      <Section
        title="Thoughts"
        subtitle="杂谈杂想，随手记录的片段"
        padding="lg"
      >
        <Container>
          {/* Tag filter */}
          <div className="flex flex-wrap gap-2 mb-10">
            <button
              onClick={() => setActiveTagSlug(null)}
              className={cn(
                'px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-base',
                activeTagSlug === null
                  ? 'bg-accent text-accent-foreground shadow-sm'
                  : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              All
            </button>
            {tags.map(tag => (
              <button
                key={tag.id}
                onClick={() => setActiveTagSlug(tag.slug)}
                className={cn(
                  'px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-base',
                  activeTagSlug === tag.slug
                    ? 'bg-accent text-accent-foreground shadow-sm'
                    : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                {tag.name}
              </button>
            ))}
          </div>

          {isLoading && (
            <div className="space-y-8">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse">
                  <div className="h-5 w-16 bg-muted rounded mb-4" />
                  <div className="space-y-4 pl-8">
                    {[1, 2].map(j => (
                      <div key={j} className="h-16 bg-muted rounded" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isLoading && thoughts.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <p className="text-lg">暂时还没有内容</p>
              <p className="text-sm mt-2">稍后再来看看</p>
            </div>
          )}

          {!isLoading && years.map(year => (
            <div key={year} className="mb-12">
              {/* Year heading */}
              <div className="flex items-center gap-4 mb-6">
                <span className="text-2xl font-bold text-foreground/30 tabular-nums">
                  {year}
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Timeline entries */}
              <div className="relative pl-10">
                {/* Vertical line */}
                <div className="absolute left-3 top-2 bottom-2 w-px bg-border" />

                <div className="space-y-8">
                  {grouped[year].map(thought => {
                    const tags = getThoughtTags(thought)
                    return (
                      <div key={thought.id} className="relative reveal">
                        {/* Timeline dot */}
                        <div className="absolute -left-8 top-1.5 w-2 h-2 rounded-full bg-accent/60 ring-2 ring-background" />

                        <div className="flex items-start gap-4">
                          {/* Date */}
                          <span className="text-xs text-muted-foreground/60 tabular-nums pt-0.5 w-10 shrink-0">
                            {formatDate(thought.createdAt)}
                          </span>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <Link
                              to={`/thoughts/${thought.id}`}
                              className="group block"
                            >
                              {thought.title ? (
                                <>
                                  <h3 className="text-base font-medium text-foreground group-hover:text-accent transition-colors duration-base leading-snug mb-1">
                                    {thought.title}
                                  </h3>
                                  {thought.excerpt && (
                                    <p className="text-sm text-muted-foreground line-clamp-4 leading-relaxed">
                                      {thought.excerpt}
                                    </p>
                                  )}
                                </>
                              ) : (
                                <p className="text-sm text-muted-foreground line-clamp-4 leading-relaxed group-hover:text-accent/80 transition-colors duration-base">
                                  {thought.excerpt}
                                </p>
                              )}
                            </Link>

                            {tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {tags.map(tag => (
                                  <button
                                    key={tag.id}
                                    onClick={() => setActiveTagSlug(tag.slug)}
                                    className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hover:bg-accent/10 hover:text-accent transition-colors duration-base"
                                  >
                                    #{tag.name}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ))}
        </Container>
      </Section>
    </div>
  )
}
