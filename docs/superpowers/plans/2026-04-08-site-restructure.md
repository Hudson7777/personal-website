# Site Restructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 重构个人网站导航结构，新增 About Me 页、Thoughts 时间轴页，扩展 Articles 分类，改版首页。

**Architecture:** 前端纯改动为主——新增两个页面组件、修改导航、更新路由和类型定义；后端只改 `articleSchema.ts` 的分类枚举。Thoughts 复用 Article 数据模型（category='thoughts'），About Me 为静态内容页面。

**Tech Stack:** React 18 + TypeScript + Vite + Tailwind CSS，后端 Express + Zod，数据库 Prisma + PostgreSQL

---

## File Map

**新建：**
- `apps/frontend/src/pages/About.tsx` — About Me 独立页面（静态内容，四章节）
- `apps/frontend/src/pages/Thoughts.tsx` — Thoughts 时间轴页面（按年分组，标签筛选）

**修改：**
- `apps/backend/src/schemas/articleSchema.ts` — 更新 ArticleCategory 枚举
- `apps/frontend/src/data/mockArticles.ts` — 更新 ArticleCategory 类型
- `apps/frontend/src/pages/Articles.tsx` — 更新分类 tab 标签（删除 travel/photography，加 investment）
- `apps/frontend/src/pages/AdminArticleEditor.tsx` — 更新分类选择器
- `apps/frontend/src/components/Layout.tsx` — 更新导航 navItems
- `apps/frontend/src/App.tsx` — 新增路由
- `apps/frontend/src/pages/Home.tsx` — 改版首页（About Me 模块移至 Hero 下方，内容重写）

---

## Task 1: 更新 ArticleCategory 类型（后端 + 前端）

**Files:**
- Modify: `apps/backend/src/schemas/articleSchema.ts`
- Modify: `apps/frontend/src/data/mockArticles.ts`

- [ ] **Step 1: 更新后端 schema**

编辑 `apps/backend/src/schemas/articleSchema.ts`，将第 6 行改为：

```ts
export const ArticleCategory = z.enum(['ai', 'history', 'investment', 'thoughts'])
```

- [ ] **Step 2: 更新前端类型**

编辑 `apps/frontend/src/data/mockArticles.ts`，将第 6 行改为：

```ts
export type ArticleCategory = 'ai' | 'history' | 'investment' | 'thoughts'
```

- [ ] **Step 3: 验证类型检查**

```bash
cd /Users/haoran/Desktop/personal-website && pnpm type-check
```

预期：输出 type-check 结果，可能有因 travel/photography 引用导致的类型错误——记录下来，Task 2 修复。

- [ ] **Step 4: Commit**

```bash
cd /Users/haoran/Desktop/personal-website
git add apps/backend/src/schemas/articleSchema.ts apps/frontend/src/data/mockArticles.ts
git commit -m "feat: update ArticleCategory enum - add investment/thoughts, remove travel/photography"
```

---

## Task 2: 更新 Articles 页分类 tab + 管理后台编辑器

**Files:**
- Modify: `apps/frontend/src/pages/Articles.tsx`
- Modify: `apps/frontend/src/pages/AdminArticleEditor.tsx`

- [ ] **Step 1: 更新 Articles.tsx 分类 tab**

编辑 `apps/frontend/src/pages/Articles.tsx`，替换 `CATEGORY_LABELS` 和 `FILTER_TABS`：

```tsx
type FilterCategory = ArticleCategory | 'all'

const CATEGORY_LABELS: Record<FilterCategory, string> = {
  all: 'All',
  ai: 'AI',
  history: 'History',
  investment: 'Investment',
  thoughts: 'Thoughts',  // 保留类型完整性，但不在此页显示
}

const FILTER_TABS: FilterCategory[] = ['all', 'ai', 'history', 'investment']
```

注意：`thoughts` 从 `FILTER_TABS` 中排除，不在 Articles 页显示。

- [ ] **Step 2: 更新 AdminArticleEditor.tsx 分类选择器**

编辑 `apps/frontend/src/pages/AdminArticleEditor.tsx`，替换第 17-22 行的 `CATEGORIES` 常量：

```tsx
const CATEGORIES: { value: ArticleCategory; label: string }[] = [
  { value: 'ai',         label: 'AI Articles' },
  { value: 'history',    label: 'History' },
  { value: 'investment', label: 'Investment' },
  { value: 'thoughts',   label: 'Thoughts' },
]
```

同时将第 78 行的默认 category 改为：

```tsx
const [category, setCategory] = useState<ArticleCategory>('ai')
```

（默认值不变，但需确认类型匹配新枚举）

- [ ] **Step 3: 验证类型检查通过**

```bash
cd /Users/haoran/Desktop/personal-website && pnpm type-check
```

预期：无类型错误（travel/photography 引用已全部清除）。

- [ ] **Step 4: Commit**

```bash
git add apps/frontend/src/pages/Articles.tsx apps/frontend/src/pages/AdminArticleEditor.tsx
git commit -m "feat: update Articles page tabs and admin editor categories"
```

---

## Task 3: 更新导航 + 路由

**Files:**
- Modify: `apps/frontend/src/components/Layout.tsx`
- Modify: `apps/frontend/src/App.tsx`

- [ ] **Step 1: 更新 Layout.tsx 导航项**

编辑 `apps/frontend/src/components/Layout.tsx`，替换第 26-32 行的 `navItems`：

```tsx
const navItems = [
  { path: '/',            label: 'Home' },
  { path: '/about',       label: 'About Me' },
  { path: '/articles',    label: 'Articles' },
  { path: '/thoughts',    label: 'Thoughts' },
  { path: '/travel',      label: 'Travel' },
  { path: '/photography', label: 'Photography' },
]
```

- [ ] **Step 2: 更新 App.tsx 路由**

编辑 `apps/frontend/src/App.tsx`，在 public routes 中新增（在 `<Route path="/history" .../>` 后面）：

```tsx
import About from './pages/About'
import Thoughts from './pages/Thoughts'
```

并在路由中添加（紧接在 `/history/:id` 后）：

```tsx
<Route path="/about" element={<About />} />
<Route path="/thoughts" element={<Thoughts />} />
<Route path="/thoughts/:id" element={<ArticleDetail />} />
```

注意：此时 `About` 和 `Thoughts` 组件还不存在，类型检查会报错——Task 4 和 Task 5 会创建它们。

- [ ] **Step 3: Commit**

```bash
git add apps/frontend/src/components/Layout.tsx apps/frontend/src/App.tsx
git commit -m "feat: add About Me and Thoughts routes and nav items"
```

---

## Task 4: 创建 About Me 页面

**Files:**
- Create: `apps/frontend/src/pages/About.tsx`

- [ ] **Step 1: 创建 About.tsx**

创建文件 `apps/frontend/src/pages/About.tsx`，内容如下：

```tsx
import Section from '@/components/Section'
import Container from '@/components/Container'
import SEO from '@/components/SEO'

interface Chapter {
  id: string
  title: string
  quote: string
  content: string[]
}

const chapters: Chapter[] = [
  {
    id: 'origin',
    title: '从何而来',
    quote: '此心安处是吾乡',
    content: [
      '00年生人，25届校招生，在不南不北的安徽度过了人生的前18年，然后去了特别南的香港读了本科，又去了特别北的波士顿读了研。',
      '求职时唯一不想去的城市就是北京，但谁曾想阴差阳错最终来了这。',
      'ISTP-A，从前是无可救药的P人，现在为了工作在逐渐从P向J发展。',
    ],
  },
  {
    id: 'work',
    title: '工作中的我',
    quote: '烟雨任平生',
    content: [
      '本科的时候搞计算机视觉，研究生的时候学人机交互，入职之后先做前端后做数据，被动地实现了自己全栈的梦想。',
      '变的是领域，不变的是对AI贯穿始终的热情，时至今日依然记得ChatGPT刚推出时的惊艳，以及Sonnet 3.7更新时的震撼，目前还在积极拥抱AI。',
      '目前自己的原则不算多，记得起来的有：永远记得回复同事的消息，永远不打扰休假中的同事。始终坚信工作的目的是为了更快乐地生活，当然这不意味着我在工作中不会全力以赴。',
    ],
  },
  {
    id: 'life',
    title: '生活里的我',
    quote: '诗酒趁年华',
    content: [
      '理科是工作，文科才是梦想。对历史、政治、经济、地理、诗词等各类人文社科均比较感兴趣。',
      '日常兴趣比较杂，包括但不限于：看书、电影&剧、各类游戏（即时战略、FPS、RPG、P社的、米哈游的）、体育赛事（篮球、足球、F1、UFC、NFL）、研究股市、摄影。',
      '无可救药的乐观派，被很多朋友评价为"超绝钝感力"。从本科开始变成了solo trip爱好者，非常享受一个人在陌生的城市可以随时随地为身边的小巧思驻足的感觉。',
      '从小就是博物馆重度患者。相信对一座城市最大的敬意就是探索她的每一个角落，所以上班以来基本每个周末都出门呼吸点新鲜空气。',
    ],
  },
  {
    id: 'future',
    title: '到何而去',
    quote: '千里快哉风',
    content: [
      '做一个充实的人。',
      '做一个真实的人。',
      '做一个有趣的人。',
      '做一个快乐的人。',
      '做一个在AI时代中，依然有血有肉的人。',
    ],
  },
]

export default function About() {
  return (
    <div>
      <SEO
        title="About Me"
        description="从何而来，工作中的我，生活里的我，到何而去。"
        url="/about"
        type="website"
      />

      <Section
        title="About Me"
        subtitle="一些关于我的碎片"
        padding="lg"
      >
        <Container size="sm">
          <div className="space-y-12">
            {chapters.map((chapter, index) => (
              <div
                key={chapter.id}
                className="card-base p-8 sm:p-10 reveal"
                style={{ transitionDelay: `${index * 80}ms` }}
              >
                {/* Chapter header */}
                <div className="mb-6">
                  <h2 className="text-2xl font-semibold text-foreground mb-3">
                    {chapter.title}
                  </h2>
                  <p className="text-sm italic text-muted-foreground/70 border-l-2 border-accent/40 pl-3">
                    {chapter.quote}
                  </p>
                </div>

                {/* Chapter content */}
                <div className="space-y-4">
                  {chapter.content.map((para, i) => (
                    <p key={i} className="text-base leading-relaxed text-muted-foreground">
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </div>
  )
}
```

- [ ] **Step 2: 验证类型检查**

```bash
cd /Users/haoran/Desktop/personal-website && pnpm type-check
```

预期：Task 3 中 About 导入的类型错误消失。

- [ ] **Step 3: 浏览器验证**

在浏览器访问 http://localhost:5177/about，确认：
- 四个章节卡片正常渲染
- 引言斜体样式正确
- 导航 About Me tab 高亮

- [ ] **Step 4: Commit**

```bash
git add apps/frontend/src/pages/About.tsx
git commit -m "feat: add About Me page with four chapters from personal intro"
```

---

## Task 5: 创建 Thoughts 时间轴页面

**Files:**
- Create: `apps/frontend/src/pages/Thoughts.tsx`

- [ ] **Step 1: 创建 Thoughts.tsx**

创建文件 `apps/frontend/src/pages/Thoughts.tsx`，内容如下：

```tsx
import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useArticles } from '@/hooks/useArticles'
import { Article } from '@/data/mockArticles'
import Container from '@/components/Container'
import Section from '@/components/Section'
import SEO from '@/components/SEO'
import { cn } from '@/lib/utils'

const PRESET_TAGS = ['All', 'AI', '职场', '生活', '投资', '读书', '随想']

function groupByYear(articles: Article[]): Record<string, Article[]> {
  return articles.reduce((acc, article) => {
    const year = new Date(article.createdAt).getFullYear().toString()
    if (!acc[year]) acc[year] = []
    acc[year].push(article)
    return acc
  }, {} as Record<string, Article[]>)
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

function getArticleTags(article: Article): string[] {
  if (!article.tags) return []
  const raw = Array.isArray(article.tags) ? article.tags : article.tags.split(',')
  return raw.map((t: string) => t.trim()).filter(Boolean)
}

export default function Thoughts() {
  const [activeTag, setActiveTag] = useState('All')
  const { articles, isLoading } = useArticles({ category: 'thoughts' })

  const filtered = useMemo(() => {
    if (activeTag === 'All') return articles
    return articles.filter(a => getArticleTags(a).includes(activeTag))
  }, [articles, activeTag])

  const grouped = useMemo(() => groupByYear(filtered), [filtered])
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
            {PRESET_TAGS.map(tag => (
              <button
                key={tag}
                onClick={() => setActiveTag(tag)}
                className={cn(
                  'px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-base',
                  activeTag === tag
                    ? 'bg-accent text-accent-foreground shadow-sm'
                    : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                {tag}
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

          {!isLoading && filtered.length === 0 && (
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
              <div className="relative pl-6">
                {/* Vertical line */}
                <div className="absolute left-0 top-2 bottom-2 w-px bg-border" />

                <div className="space-y-8">
                  {grouped[year].map(article => {
                    const tags = getArticleTags(article)
                    return (
                      <div key={article.id} className="relative reveal">
                        {/* Timeline dot */}
                        <div className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-accent/60 ring-2 ring-background" />

                        <div className="flex items-start gap-4">
                          {/* Date */}
                          <span className="text-xs text-muted-foreground/60 tabular-nums pt-0.5 w-10 shrink-0">
                            {formatDate(article.createdAt)}
                          </span>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <Link
                              to={`/thoughts/${article.id}`}
                              className="group block"
                            >
                              <h3 className="text-base font-medium text-foreground group-hover:text-accent transition-colors duration-base leading-snug mb-1">
                                {article.title}
                              </h3>
                              {article.excerpt && (
                                <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                                  {article.excerpt}
                                </p>
                              )}
                            </Link>

                            {tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {tags.map(tag => (
                                  <button
                                    key={tag}
                                    onClick={() => setActiveTag(tag)}
                                    className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground hover:bg-accent/10 hover:text-accent transition-colors duration-base"
                                  >
                                    #{tag}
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
```

- [ ] **Step 2: 验证类型检查**

```bash
cd /Users/haoran/Desktop/personal-website && pnpm type-check
```

预期：全部通过，无错误。

- [ ] **Step 3: 浏览器验证**

访问 http://localhost:5177/thoughts，确认：
- 页面正常渲染（空状态显示"暂时还没有内容"）
- 标签筛选按钮正常显示
- 导航 Thoughts tab 高亮

- [ ] **Step 4: Commit**

```bash
git add apps/frontend/src/pages/Thoughts.tsx
git commit -m "feat: add Thoughts timeline page with tag filtering"
```

---

## Task 6: 改版首页

**Files:**
- Modify: `apps/frontend/src/pages/Home.tsx`

- [ ] **Step 1: 更新 Home.tsx**

将 `apps/frontend/src/pages/Home.tsx` 完整替换为：

```tsx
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
```

- [ ] **Step 2: 浏览器验证**

访问 http://localhost:5177/，确认：
- About Me 模块出现在 Hero 下方、Latest Articles 上方
- 文案内容为新版中文个人介绍
- 原底部的 About Me 模块已消失

- [ ] **Step 3: Commit**

```bash
git add apps/frontend/src/pages/Home.tsx
git commit -m "feat: revamp homepage - move About Me to top with rewritten bio"
```

---

## Task 7: 最终验证

- [ ] **Step 1: 完整类型检查**

```bash
cd /Users/haoran/Desktop/personal-website && pnpm type-check
```

预期：0 errors。

- [ ] **Step 2: 全页面走查**

逐一访问以下路由，确认无报错、无空白页：
- http://localhost:5177/ — 首页
- http://localhost:5177/about — About Me 四章节
- http://localhost:5177/articles — 分类 tab 显示 All/AI/History/Investment
- http://localhost:5177/thoughts — 时间轴（空状态）
- http://localhost:5177/travel — 正常
- http://localhost:5177/photography — 正常

- [ ] **Step 3: 导航验证**

确认导航栏显示：Home | About Me | Articles | Thoughts | Travel | Photography（6个 tab）

- [ ] **Step 4: 管理后台验证**

访问 http://localhost:5177/admin/articles/new，确认分类选择器显示：AI Articles / History / Investment / Thoughts

- [ ] **Step 5: 移动端导航验证**

缩小浏览器窗口到 375px 宽，点击汉堡菜单，确认移动端菜单显示所有 6 个导航项。
