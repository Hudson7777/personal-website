# Type & Dead Code Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 `packages/shared/src/types.ts` 中过时的 Article 类型定义并激活前端对它的使用，同时删除 Category 系统的废弃文件。

**Architecture:** 分两条独立线并行推进：（1）类型层：修正 shared 包的 Article/ArticleCategory 定义，将前端 10 处 import 从 mockArticles.ts 迁移到 @shared/types；（2）清理层：删除 4 个 Category 残留文件并移除 index.ts 中对应的 2 行。两条线在最终 type-check 和运行验证步骤汇合。

**Tech Stack:** TypeScript, pnpm workspaces, Vite (@shared alias), tsx (backend dev server)

---

## File Map

| 操作 | 文件 |
|------|------|
| **Modify** | `packages/shared/src/types.ts` — 修正 ArticleCategory、Article、PaginatedResponse，添加 computeReadTime |
| **Modify** | `apps/frontend/src/data/mockArticles.ts` — 移除类型定义，改为从 @shared/types import |
| **Modify** | `apps/frontend/src/services/articleService.ts` |
| **Modify** | `apps/frontend/src/hooks/useArticles.ts` |
| **Modify** | `apps/frontend/src/hooks/useArticle.ts` |
| **Modify** | `apps/frontend/src/components/ArticleCard.tsx` |
| **Modify** | `apps/frontend/src/components/ArticleGrid.tsx` |
| **Modify** | `apps/frontend/src/pages/Articles.tsx` |
| **Modify** | `apps/frontend/src/pages/ArticleDetail.tsx` |
| **Modify** | `apps/frontend/src/pages/AdminArticleEditor.tsx` |
| **Modify** | `apps/frontend/src/pages/CategoryPage.tsx` |
| **Modify** | `apps/frontend/src/pages/Search.tsx` |
| **Delete** | `apps/backend/src/controllers/categoryController.ts` |
| **Delete** | `apps/backend/src/services/categoryService.ts` |
| **Delete** | `apps/backend/src/schemas/categorySchema.ts` |
| **Delete** | `apps/backend/src/routes/categories.ts` |
| **Modify** | `apps/backend/src/index.ts` — 删除 categories import 和 app.use |

---

## Task 1: 修正 packages/shared/src/types.ts

**Files:**
- Modify: `packages/shared/src/types.ts`

- [ ] **Step 1: 确认当前 type-check 通过（基线）**

```bash
cd /Users/haoran/Desktop/personal-website/apps/frontend
pnpm type-check 2>&1 | tail -5
```

期望输出：无错误（或只有已有错误）。记录当前错误数作为基线。

- [ ] **Step 2: 替换 packages/shared/src/types.ts 全文**

将文件内容替换为：

```typescript
// User types
export interface User {
  id: string
  email: string
  name: string
  createdAt: Date
  updatedAt: Date
}

// Article types — reflects actual API response shape
export type ArticleCategory = 'ai' | 'history' | 'investment'

export interface Article {
  id: string
  title: string
  excerpt?: string | null
  content: string
  category: ArticleCategory
  tags: Array<{ id: string; name: string; slug: string; color?: string | null }>
  coverImage?: string | null
  published?: boolean
  author: { id?: string; name: string; avatar?: string | null }
  createdAt: string
  updatedAt: string
  readTime?: number
  commentCount?: number
}

// Read time calculation (200 wpm, strips HTML/JSON chars)
export const computeReadTime = (content: string): number => {
  const text = content.replace(/<[^>]*>/g, '').replace(/[{}\[\]",:]/g, ' ')
  const words = text.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

// API response envelope
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
}

// Paginated response — matches sendPaginated() in backend utils/response.ts
export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// Auth types
export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  email: string
  password: string
  name: string
}

export interface AuthResponse {
  user: User
  token: string
  refreshToken?: string
}
```

注意：移除了 `CreateArticleInput`、`UpdateArticleInput`（由后端 Zod schema 管理）。`PaginatedResponse.items` 字段名从 `data` 改为 `items`（与后端 `sendPaginated()` 实际返回一致）。

- [ ] **Step 3: 同步修正 packages/shared/src/constants.ts**

```typescript
// Article categories — matches backend Zod enum in articleSchema.ts
export const ARTICLE_CATEGORIES = {
  AI: 'ai',
  HISTORY: 'history',
  INVESTMENT: 'investment',
} as const

export const CATEGORY_LABELS = {
  ai: 'AI',
  history: 'History',
  investment: 'Investment',
} as const

// Pagination
export const DEFAULT_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 100

// File upload
export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
```

注意：删除了 TRAVEL、PHOTOGRAPHY（这两个内容区块使用相册系统，不是文章分类）。

---

## Task 2: 更新 mockArticles.ts（移除类型定义）

**Files:**
- Modify: `apps/frontend/src/data/mockArticles.ts`

- [ ] **Step 1: 在文件顶部添加 import，删除本地类型定义**

将文件开头改为：

```typescript
/**
 * Mock Articles Data — types defined in packages/shared/src/types.ts
 */

import { Article, ArticleCategory, computeReadTime } from '@shared/types'
```

删除文件中原有的：
```typescript
// 删除这3项
export type ArticleCategory = 'ai' | 'history' | 'investment'
export interface Article { ... }
export const computeReadTime = (content: string): number => { ... }
```

保留：`mockArticles` 数组、`getArticlesByCategory`、`getArticleById`、`getLatestArticles`、`getRelatedArticles`（这些函数仍然可用于本地开发/测试回退）。

- [ ] **Step 2: 确认 mockArticles.ts 中不再有类型定义**

```bash
grep -n "^export type\|^export interface\|^export const computeReadTime" \
  /Users/haoran/Desktop/personal-website/apps/frontend/src/data/mockArticles.ts
```

期望输出：空（无匹配）。

---

## Task 3: 更新 10 处前端 import

**Files:** 以下 10 个文件均将 `from '@/data/mockArticles'` 中的类型 import 改为 `from '@shared/types'`

- [ ] **Step 1: apps/frontend/src/services/articleService.ts**

```typescript
// 修改前
import { Article, ArticleCategory, computeReadTime } from '@/data/mockArticles'

// 修改后
import { Article, ArticleCategory, computeReadTime } from '@shared/types'
```

- [ ] **Step 2: apps/frontend/src/hooks/useArticles.ts**

```typescript
// 修改前
import { Article, ArticleCategory } from '@/data/mockArticles'

// 修改后
import { Article, ArticleCategory } from '@shared/types'
```

- [ ] **Step 3: apps/frontend/src/hooks/useArticle.ts**

```typescript
// 修改前
import { Article } from '@/data/mockArticles'

// 修改后
import { Article } from '@shared/types'
```

- [ ] **Step 4: apps/frontend/src/components/ArticleCard.tsx**

```typescript
// 修改前
import { Article } from '@/data/mockArticles'

// 修改后
import { Article } from '@shared/types'
```

- [ ] **Step 5: apps/frontend/src/components/ArticleGrid.tsx**

```typescript
// 修改前
import { Article } from '@/data/mockArticles'

// 修改后
import { Article } from '@shared/types'
```

- [ ] **Step 6: apps/frontend/src/pages/Articles.tsx**

```typescript
// 修改前
import { ArticleCategory } from '@/data/mockArticles'

// 修改后
import { ArticleCategory } from '@shared/types'
```

- [ ] **Step 7: apps/frontend/src/pages/ArticleDetail.tsx**

```typescript
// 修改前
import { Article } from '@/data/mockArticles'

// 修改后
import { Article } from '@shared/types'
```

- [ ] **Step 8: apps/frontend/src/pages/AdminArticleEditor.tsx**

```typescript
// 修改前
import { ArticleCategory } from '@/data/mockArticles'

// 修改后
import { ArticleCategory } from '@shared/types'
```

- [ ] **Step 9: apps/frontend/src/pages/CategoryPage.tsx**

```typescript
// 修改前
import { ArticleCategory } from '@/data/mockArticles'

// 修改后
import { ArticleCategory } from '@shared/types'
```

- [ ] **Step 10: apps/frontend/src/pages/Search.tsx**

```typescript
// 修改前
import { Article } from '@/data/mockArticles'

// 修改后
import { Article } from '@shared/types'
```

- [ ] **Step 11: 运行前端 type-check**

```bash
cd /Users/haoran/Desktop/personal-website/apps/frontend
pnpm type-check 2>&1
```

期望输出：错误数 ≤ 基线（Task 1 Step 1 记录的数量）。如果出现新增错误，先修复再继续。

---

## Task 4: 删除 Category 废弃代码

**Files:**
- Delete: `apps/backend/src/controllers/categoryController.ts`
- Delete: `apps/backend/src/services/categoryService.ts`
- Delete: `apps/backend/src/schemas/categorySchema.ts`
- Delete: `apps/backend/src/routes/categories.ts`
- Modify: `apps/backend/src/index.ts`

- [ ] **Step 1: 删除 4 个文件**

```bash
rm /Users/haoran/Desktop/personal-website/apps/backend/src/controllers/categoryController.ts
rm /Users/haoran/Desktop/personal-website/apps/backend/src/services/categoryService.ts
rm /Users/haoran/Desktop/personal-website/apps/backend/src/schemas/categorySchema.ts
rm /Users/haoran/Desktop/personal-website/apps/backend/src/routes/categories.ts
```

- [ ] **Step 2: 修改 apps/backend/src/index.ts**

删除以下两行（一行 import，一行 app.use）：

```typescript
// 删除这行 import（约第 12 行）
import categoriesRouter from './routes/categories'

// 删除这行 app.use（约第 83 行）
app.use('/api/categories', categoriesRouter)
```

- [ ] **Step 3: 运行后端 type-check**

```bash
cd /Users/haoran/Desktop/personal-website/apps/backend
pnpm type-check 2>&1
```

期望输出：无错误（或 ≤ 基线错误）。

---

## Task 5: Commit

- [ ] **Step 1: 确认所有改动文件**

```bash
cd /Users/haoran/Desktop/personal-website
git diff --stat
```

期望：列出约 15 个修改文件 + 4 个删除文件。

- [ ] **Step 2: Commit**

```bash
cd /Users/haoran/Desktop/personal-website
git add -A
git commit -m "$(cat <<'EOF'
refactor: activate packages/shared types and remove category dead code

- Fix Article/ArticleCategory in packages/shared to match actual API response
  shape (tags as objects, nested author, correct categories)
- Add computeReadTime to shared package
- Migrate 10 frontend files to import from @shared/types instead of mockArticles
- Remove type definitions from mockArticles.ts (now data-only)
- Delete 4 deprecated Category files (controller/service/schema/routes)
- Remove category router from index.ts

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: 本地运行验证

- [ ] **Step 1: 启动后端开发服务器（后台）**

```bash
cd /Users/haoran/Desktop/personal-website/apps/backend
pnpm dev > /tmp/backend.log 2>&1 &
sleep 3
cat /tmp/backend.log
```

期望：看到 `🚀 Server running on http://localhost:3001`，无 TypeScript 报错。

- [ ] **Step 2: 启动前端开发服务器（后台）**

```bash
cd /Users/haoran/Desktop/personal-website/apps/frontend
pnpm dev > /tmp/frontend.log 2>&1 &
sleep 5
cat /tmp/frontend.log
```

期望：看到 `Local: http://localhost:5173/`，无 `[vite] error` 输出。

- [ ] **Step 3: 验证关键 API 端点**

```bash
# 健康检查
curl -s http://localhost:3001/api/health | python3 -m json.tool

# 文章列表（核心路由）
curl -s "http://localhost:3001/api/articles?published=true&limit=3" | python3 -m json.tool | head -30

# 确认 /api/categories 路由已移除（期望 404）
curl -s http://localhost:3001/api/categories | python3 -m json.tool
```

期望：
- health → `{"status": "ok", ...}`
- articles → `{"success": true, "data": {"items": [...], ...}}`
- categories → `{"success": false, "error": "Not Found", ...}`（404，确认路由已移除）

- [ ] **Step 4: 在浏览器验证前端**

```bash
open http://localhost:5173
```

检查以下页面无报错（浏览器 Console 无红色错误）：
- `/` 首页（文章列表、Hero 组件）
- `/articles` 文章列表页（分类过滤）
- `/articles/[任意id]` 文章详情页

- [ ] **Step 5: 停止后台服务器**

```bash
pkill -f "tsx watch src/index.ts" || true
pkill -f "vite" || true
```
