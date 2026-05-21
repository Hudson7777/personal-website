# Type & Dead Code Cleanup — Design Spec

**Date:** 2026-05-21
**Scope:** packages/shared 激活、Category 废弃代码清理
**Files affected:** ~17 个文件

---

## 背景

Code graph 分析发现 7 个问题，其中 3 个需要处理：

1. `mockArticles.ts` 兼任类型定义职责，Article/ArticleCategory 类型应迁移至 `packages/shared`
2. Category 系统在 DB 重设计时已移除，但 4 个遗留文件仍在 codebase 中（含显式 deprecated 注释）
3. `packages/shared/src/types.ts` 中的 Article 字段定义与实际 API 响应不符（tags 是对象数组而非字符串数组，author 是嵌套对象而非 authorId）

---

## 决策边界

### 不处理的项目及原因

| 项目 | 原因 |
|------|------|
| `OSSStorageService` | 有明确 TODO 注释，是刻意的未来实现占位符 |
| `apps/backend/src/types/index.ts` | Initial commit 创建，无弃用注释，可能是后端类型层预设计，不删除 |
| `Thoughts migration` guard (`NOT: { category: 'thoughts' }`) | 正确的防护性代码，保留 |
| `packages/shared` 中 User/LoginInput/AuthResponse 等 | 与 Article 修复一起清理，但保留合理设计的类型 |

---

## 方案详情

### Issue 1：激活 packages/shared，迁移 Article 类型

**目标状态：**
- `packages/shared/src/types.ts` 持有前端使用的 Article response 类型（正确字段）
- 前端 10 处 import 从 `@/data/mockArticles` 改为 `@shared/types`
- `mockArticles.ts` 只保留 mock 数据数组和工具函数，不再是类型定义文件

**packages/shared/src/types.ts 修改内容：**
```typescript
// 修正 ArticleCategory（与后端 Zod enum 对齐）
export type ArticleCategory = 'ai' | 'history' | 'investment'

// 修正 Article（反映实际 API response 结构）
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

// 新增：计算阅读时间（从 mockArticles.ts 迁移）
export function computeReadTime(content: string): number

// 修正 ApiResponse（message 可选，与实际使用对齐）
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
}

// 删除：stale 的 CreateArticleInput/UpdateArticleInput
// （这些由后端 Zod schema 管理，前端 admin editor 直接用 Article 的 Omit）

// 保留：PaginatedResponse（字段以 response.ts 为准）
export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

// 保留：User、LoginInput、RegisterInput、AuthResponse（合理设计，暂无使用但不删）
```

**前端 10 处外部 import 更新（+ mockArticles.ts 自身新增 import）：**
```typescript
// 修改前（各文件按需导入）
import { Article, ArticleCategory, computeReadTime } from '@/data/mockArticles'

// 修改后
import { Article, ArticleCategory, computeReadTime } from '@shared/types'
```

涉及文件（共 11 个改动点）：
- `apps/frontend/src/services/articleService.ts`（Article, ArticleCategory, computeReadTime）
- `apps/frontend/src/hooks/useArticles.ts`（Article, ArticleCategory）
- `apps/frontend/src/hooks/useArticle.ts`（Article）
- `apps/frontend/src/components/ArticleCard.tsx`（Article）
- `apps/frontend/src/components/ArticleGrid.tsx`（Article）
- `apps/frontend/src/pages/Articles.tsx`（ArticleCategory）
- `apps/frontend/src/pages/ArticleDetail.tsx`（Article）
- `apps/frontend/src/pages/AdminArticleEditor.tsx`（ArticleCategory）
- `apps/frontend/src/pages/CategoryPage.tsx`（ArticleCategory）
- `apps/frontend/src/pages/Search.tsx`（Article）
- `apps/frontend/src/data/mockArticles.ts`（移除类型定义，新增 `import { Article, ArticleCategory } from '@shared/types'`）

**mockArticles.ts 修改：**
- 移除 Article interface 和 ArticleCategory type 定义
- 移除 computeReadTime 函数定义
- 顶部添加 `import { Article, ArticleCategory } from '@shared/types'`
- mock 数据数组和工具函数保留

---

### Issue 2：删除 Category 废弃代码

**删除文件（4 个）：**
- `apps/backend/src/controllers/categoryController.ts`（内容：`export {}`，注释明确标记 deprecated）
- `apps/backend/src/services/categoryService.ts`（内容：`export {}`，注释明确标记 deprecated）
- `apps/backend/src/schemas/categorySchema.ts`（有实际内容但 Category 模型已从 DB 移除）
- `apps/backend/src/routes/categories.ts`（空路由，注释标记 deprecated）

**修改 apps/backend/src/index.ts（2 行）：**
```typescript
// 删除
import categoriesRouter from './routes/categories'
// 删除
app.use('/api/categories', categoriesRouter)
```

---

## 不改动的文件（确认）

- `apps/backend/src/types/index.ts` — 保留（Initial commit 预设计）
- `apps/backend/src/utils/storage.ts` — 保留（OSSStorageService 是有意的 TODO）
- `apps/backend/src/services/articleService.ts` 中的 `NOT: { category: 'thoughts' }` — 保留

---

## 验证标准

1. `tsc` 无新增 type error（前端、后端均通过）
2. 前端 `vite build` 无报错
3. 删除 category 文件后后端启动无报错（`ts-node` / `tsx`）
4. `mockArticles.ts` 中不再有任何类型定义
5. `packages/shared/src/types.ts` 中 `ArticleCategory` 与后端 `articleSchema.ts` 的 Zod enum 一致
