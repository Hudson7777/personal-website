import { useProfile } from '@/hooks/useProfile'
import { useArticles } from '@/hooks/useArticles'
import Hero from '@/components/Hero'
import Section from '@/components/Section'
import Container from '@/components/Container'
import ArticleGrid from '@/components/ArticleGrid'
import InterestsSection from '@/components/InterestsSection'
import SEO from '@/components/SEO'

export default function Home() {
  const { profile, interests, isLoading: profileLoading } = useProfile()
  const { articles, isLoading: articlesLoading } = useArticles({ limit: 3 })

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
