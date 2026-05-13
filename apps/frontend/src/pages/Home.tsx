import { Link } from 'react-router-dom'
import { useProfile } from '@/hooks/useProfile'
import { useArticles } from '@/hooks/useArticles'
import { useThoughts } from '@/hooks/useThoughts'
import Hero from '@/components/Hero'
import Section from '@/components/Section'
import Container from '@/components/Container'
import ArticleGrid from '@/components/ArticleGrid'
import InterestsSection from '@/components/InterestsSection'
import SEO from '@/components/SEO'

function formatThoughtDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

export default function Home() {
  const { profile, interests, isLoading: profileLoading } = useProfile()
  const { articles, isLoading: articlesLoading } = useArticles({ limit: 3 })
  const { thoughts, isLoading: thoughtsLoading } = useThoughts()

  if (profileLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-80 bg-muted" />
      </div>
    )
  }

  if (!profile) {
    return (
      <Container>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Failed to load profile</p>
        </div>
      </Container>
    )
  }

  return (
    <div>
      <SEO
        title="Personal"
        description="前端转全栈数据开发，热爱AI、历史人文、solo旅行与摄影。"
        url="/"
        type="website"
      />

      {/* Hero */}
      <Hero profile={profile} />

      {/* About Me — moved to top, rewritten from personal intro */}
      <Section title="About Me" padding="lg">
        <Container size="sm">
          <div className="card-base p-8 sm:p-10 space-y-4 reveal">
            <p className="text-lg leading-relaxed text-muted-foreground">
              本科计算机视觉，研究生人机交互，入职后前端转数据，被动实现了全栈梦想。变的是领域，不变的是对AI贯穿始终的热情。
            </p>
            <p className="text-lg leading-relaxed text-muted-foreground">
              理科是工作，文科才是梦想。热爱历史人文、solo旅行、摄影和研究股市，相信对一座城市最大的敬意就是探索她的每一个角落。
            </p>
            <p className="text-lg leading-relaxed text-muted-foreground">
              无可救药的乐观派，坚信工作的目的是为了更快乐地生活。
            </p>
            <div className="pt-2">
              <Link
                to="/about"
                className="text-sm font-medium text-accent hover:text-accent/80 transition-colors duration-base"
              >
                了解更多 →
              </Link>
            </div>
          </div>
        </Container>
      </Section>

      {/* Latest Articles */}
      <Section
        title="Latest Articles"
        subtitle="Explore my recent thoughts and insights"
        padding="lg"
      >
        <Container>
          <ArticleGrid articles={articles} isLoading={articlesLoading} />
        </Container>
      </Section>

      {/* Latest Thoughts */}
      <Section
        title="Latest Thoughts"
        subtitle="随手记录的片段"
        padding="lg"
      >
        <Container>
          {thoughtsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse flex gap-4">
                  <div className="h-4 w-10 bg-muted rounded" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 bg-muted rounded" />
                    <div className="h-3 w-1/2 bg-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {thoughts.slice(0, 5).map(thought => (
                <div key={thought.id} className="relative reveal">
                  <div className="flex items-start gap-4">
                    <span className="text-xs text-muted-foreground/60 tabular-nums pt-0.5 w-10 shrink-0">
                      {formatThoughtDate(thought.createdAt)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/thoughts/${thought.id}`}
                        className="group block"
                      >
                        <h3 className="text-base font-medium text-foreground group-hover:text-accent transition-colors duration-base leading-snug mb-1">
                          {thought.title || thought.excerpt || '随想'}
                        </h3>
                        {thought.excerpt && thought.title && (
                          <p className="text-sm text-muted-foreground line-clamp-1 leading-relaxed">
                            {thought.excerpt}
                          </p>
                        )}
                      </Link>
                      {thought.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {thought.tags.slice(0, 3).map(tag => (
                            <span
                              key={tag.id}
                              className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground"
                              style={tag.color ? { backgroundColor: tag.color + '20', color: tag.color } : undefined}
                            >
                              #{tag.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              <div className="pt-2">
                <Link
                  to="/thoughts"
                  className="text-sm font-medium text-accent hover:text-accent/80 transition-colors duration-base"
                >
                  查看全部随想 →
                </Link>
              </div>
            </div>
          )}
        </Container>
      </Section>

      {/* Interests */}
      <Section
        title="Interests & Hobbies"
        subtitle="Discover what I'm passionate about"
        padding="lg"
      >
        <Container>
          <InterestsSection interests={interests} isLoading={profileLoading} />
        </Container>
      </Section>
    </div>
  )
}
