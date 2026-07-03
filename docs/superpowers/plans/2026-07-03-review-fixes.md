# 对抗性审查修复 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复 2026-07-02 对抗性审查报告中「立即」+「近期」两档全部问题（4 个必修缺陷 + 8 个 Warning 级问题），范围限本地开发；线上部署相关（P5 邮件验证 / P6 对象存储 / 8.2 httpOnly cookie）及 LOW 级项不在本计划内。

**Architecture:** 全部是对既有模块的点状修复，不引入新依赖、不新增模块。后端修复集中在 services/controllers/middleware 三层已有文件；数据库仅新增一个 Thought 复合索引 migration；前端改动为 auth store 的 logout 闭环和 useAdminList 内部迁移到 TanStack Query（对调用方零改动）。

**Tech Stack:** Express + Prisma 5.22 (Neon PostgreSQL) + Zod / React 18 + Zustand + TanStack Query v5 / Vitest 2

## Global Constraints

- 只改任务列出的文件与行为，不顺手重构周边代码（用户 CLAUDE.md 规则）
- 不添加计划外的错误处理、fallback、注释
- 改动造成的孤儿（unused import/variable/function）必须同一任务内清理
- 每个任务独立 commit；**commit 前必须经用户确认**（用户 CLAUDE.md 规则——执行时先完成所有代码改动与验证，commit 步骤集中征求一次确认后批量执行）
- 测试命令：`pnpm --filter backend test`；全量门控：`pnpm type-check && pnpm lint && pnpm build`（与 CI 一致）
- 后端测试是纯单元测试（vitest，无 DB），对 prisma 的依赖用 `vi.mock('../lib/prisma')` 隔离
- Prisma migration 需要 `DIRECT_URL`（Neon 直连），命令 `pnpm --filter backend exec prisma migrate dev`

---

### Task 1: F-2 修复文章详情 API 泄露待审/隐藏评论（HIGH）

**Files:**
- Modify: `apps/backend/src/services/articleService.ts:82-101`（getArticleById）

**Interfaces:**
- Produces: `getArticleById(id, scope)` 返回值不再含 `comments` 数组，`commentCount` 由 `_count` 提供（`mapArticleTags` 已兼容此形状，无需改动）

背景：`getArticleById` 内嵌 `include.comments` 无 status/deletedAt 过滤，任何人 GET `/api/articles/:id` 可拿到 PENDING/HIDDEN/SPAM 评论全文。前端评论一律走 `/articles/:id/comments` 子路由（`apps/frontend/src/services/commentService.ts:29`），内嵌数据无消费方，直接删除。

- [ ] **Step 1: 确认前端无消费方**

Run: `grep -rn "\.comments" apps/frontend/src --include="*.tsx" --include="*.ts" | grep -v "commentService\|CommentList\|CommentForm\|setComments\|comments,\|commentsLoading"`
Expected: 无「从 article 对象上取 comments」的命中（ArticleDetail 的 comments state 来自 commentService.getComments）

- [ ] **Step 2: 改用 articleInclude**

`getArticleById` 的 include 换成文件顶部已有的 `articleInclude`（含 author/tags/_count，不含 comments）：

```ts
async getArticleById(id: string, scope: Scope = 'public') {
  const article = await prisma.article.findFirst({
    where: { id, ...visibilityWhere(scope) },
    include: articleInclude,
  })

  if (!article) {
    throw new NotFoundError('Article')
  }

  return mapArticleTags(article)
}
```

- [ ] **Step 3: 验证**

Run: `pnpm --filter backend exec tsc --noEmit -p . && pnpm --filter backend test`
Expected: 编译通过，17 tests pass

Run: `curl -s http://localhost:3001/api/articles/<任一文章id> | head -c 400`（需 `pnpm dev` 起后端）
Expected: 响应中无 `"comments":[`，有 `"commentCount"`

- [ ] **Step 4: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/services/articleService.ts
git commit -m "fix(security): stop leaking moderated comments via article detail API"
```

---

### Task 2: F-3 评论编辑重跑反垃圾（MED）

**Files:**
- Modify: `apps/backend/src/services/commentService.ts:153-181`（updateComment）
- Create: `apps/backend/src/__tests__/commentModeration.test.ts`

**Interfaces:**
- Consumes: `isLikelySpam(content)`（`../lib/antispam`，文件已 import）
- Produces: `updateComment(commentId, content, userId, isAdmin)` 签名不变；非 admin 编辑命中反垃圾时评论 status 置回 `'PENDING'`

- [ ] **Step 1: 写失败测试**

新建 `apps/backend/src/__tests__/commentModeration.test.ts`：

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../lib/prisma', () => ({
  default: {
    article: { findUnique: vi.fn() },
    comment: { findUnique: vi.fn(), update: vi.fn(), create: vi.fn() },
  },
}))

import prisma from '../lib/prisma'
import { commentService } from '../services/commentService'

const db = prisma as unknown as {
  article: { findUnique: ReturnType<typeof vi.fn> }
  comment: {
    findUnique: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    create: ReturnType<typeof vi.fn>
  }
}

const spamContent = 'buy https://a.com https://b.com https://c.com'

describe('updateComment 反垃圾重检', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.comment.findUnique.mockResolvedValue({
      id: 'c1', authorId: 'u1', deletedAt: null, status: 'VISIBLE', articleId: 'a1',
    })
    db.comment.update.mockResolvedValue({ id: 'c1', author: { id: 'u1', name: 'n', avatar: null } })
  })

  it('非 admin 编辑为垃圾内容 → status 重置为 PENDING', async () => {
    await commentService.updateComment('c1', spamContent, 'u1', false)
    expect(db.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { content: spamContent, status: 'PENDING' } })
    )
  })

  it('非 admin 编辑为正常内容 → 不动 status', async () => {
    await commentService.updateComment('c1', 'a normal reply', 'u1', false)
    expect(db.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { content: 'a normal reply' } })
    )
  })

  it('admin 编辑垃圾内容 → 不动 status', async () => {
    db.comment.findUnique.mockResolvedValue({
      id: 'c1', authorId: 'other', deletedAt: null, status: 'VISIBLE', articleId: 'a1',
    })
    await commentService.updateComment('c1', spamContent, 'admin1', true)
    expect(db.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { content: spamContent } })
    )
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter backend exec vitest run src/__tests__/commentModeration.test.ts`
Expected: 第 1 个用例 FAIL（update 收到的 data 无 status），第 2、3 个 PASS

- [ ] **Step 3: 最小实现**

`updateComment` 中权限检查之后、`prisma.comment.update` 处改为：

```ts
    // 编辑内容同样过反垃圾：非 admin 命中则退回待审，防止「先发正常评论再改成垃圾」绕过
    const flaggedAsSpam = !isAdmin && isLikelySpam(content)

    const updatedComment = await prisma.comment.update({
      where: { id: commentId },
      data: flaggedAsSpam ? { content, status: 'PENDING' } : { content },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter backend exec vitest run src/__tests__/commentModeration.test.ts`
Expected: 3 tests PASS

- [ ] **Step 5: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/services/commentService.ts apps/backend/src/__tests__/commentModeration.test.ts
git commit -m "fix(security): re-run antispam check when a comment is edited"
```

---

### Task 3: F-4 禁止回复非 VISIBLE 评论（MED）

**Files:**
- Modify: `apps/backend/src/services/commentService.ts:111-124`（createComment 的 parent 校验）
- Test: `apps/backend/src/__tests__/commentModeration.test.ts`（追加 describe 块）

**Interfaces:**
- Consumes: Task 2 建立的 prisma mock 与测试文件
- Produces: `createComment` 在父评论 `status !== 'VISIBLE'` 时抛 `ValidationError`

- [ ] **Step 1: 追加失败测试**

在 `commentModeration.test.ts` 末尾追加：

```ts
describe('createComment 父评论状态校验', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.article.findUnique.mockResolvedValue({ id: 'a1', published: true })
    db.comment.create.mockResolvedValue({ id: 'c2', author: { id: 'u1', name: 'n', avatar: null } })
  })

  it('回复 PENDING 父评论 → 抛 ValidationError', async () => {
    db.comment.findUnique.mockResolvedValue({
      id: 'p1', articleId: 'a1', deletedAt: null, status: 'PENDING',
    })
    await expect(
      commentService.createComment('a1', 'u1', 'a reply', 'p1')
    ).rejects.toThrowError(/not visible/i)
    expect(db.comment.create).not.toHaveBeenCalled()
  })

  it('回复 VISIBLE 父评论 → 正常创建', async () => {
    db.comment.findUnique.mockResolvedValue({
      id: 'p1', articleId: 'a1', deletedAt: null, status: 'VISIBLE',
    })
    await commentService.createComment('a1', 'u1', 'a reply', 'p1')
    expect(db.comment.create).toHaveBeenCalledOnce()
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter backend exec vitest run src/__tests__/commentModeration.test.ts`
Expected: 「回复 PENDING 父评论」FAIL（当前不抛错），其余 PASS

- [ ] **Step 3: 最小实现**

`createComment` 中「Ensure parent comment belongs to the same article」检查之后追加：

```ts
      // 只能回复公开可见的评论：父评论待审/隐藏/垃圾时，回复会成为树上的孤儿节点（发了但永远不显示）
      if (parentComment.status !== 'VISIBLE') {
        throw new ValidationError('Cannot reply to a comment that is not visible')
      }
```

- [ ] **Step 4: 跑全量测试确认通过**

Run: `pnpm --filter backend test`
Expected: 全部 PASS（17 + 新增 5 = 22 tests）

- [ ] **Step 5: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/services/commentService.ts apps/backend/src/__tests__/commentModeration.test.ts
git commit -m "fix(comments): reject replies to non-visible parent comments"
```

---

### Task 4: F-1 前端 logout 调用后端吊销接口（HIGH）

**Files:**
- Modify: `apps/frontend/src/stores/auth.ts:97-103`（logout）

**Interfaces:**
- Consumes: 后端 `POST /api/auth/logout`（authMiddleware 保护，自增 tokenVersion，已存在且正确）
- Produces: `logout()` 签名不变（同步 void），调用方（Layout/AdminLayout/api.ts）零改动

背景：`logout()` 只清本地状态，后端吊销接口从未被调用，登出后 90 天 refresh token 依然有效。fire-and-forget 调用，失败不阻断本地清理（api.ts 的 401→refresh 失败路径也会调 logout，此时 token 已失效、后端返回 401，无害）。

- [ ] **Step 1: 实现**

```ts
  logout: () => {
    const accessToken = get().accessToken
    if (accessToken) {
      // fire-and-forget：通知后端自增 tokenVersion，吊销该用户所有已签发 token；失败不阻断本地清理
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {})
    }
    set({ user: null, accessToken: null, refreshToken: null, isAdmin: false })
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('userRole')
    localStorage.removeItem('user')
  },
```

- [ ] **Step 2: 运行时验证（关键路径，必须实测）**

`pnpm dev` 起前后端，浏览器操作：
1. 读者账号登录 → DevTools Application 里复制 refreshToken
2. 点击 header 登出 → Network 面板确认发出 `POST /api/auth/logout` 且返回 200
3. 用复制的旧 refreshToken 调 `curl -s -X POST http://localhost:3001/api/auth/refresh -H 'Content-Type: application/json' -d '{"refreshToken":"<旧token>"}'`
Expected: 返回 401 "Session expired"（tokenVersion 已自增，旧 refresh token 作废）

- [ ] **Step 3: Commit（待用户确认后执行）**

```bash
git add apps/frontend/src/stores/auth.ts
git commit -m "fix(security): call backend revocation endpoint on logout"
```

---

### Task 5: 路径穿越检查补目录分隔符（LOW 成本顺手修）

**Files:**
- Modify: `apps/backend/src/middleware/upload.ts:88-93`（deleteUploadedFile）

- [ ] **Step 1: 实现**

```ts
    const filePath = path.resolve(UPLOAD_DIR, filename)

    // 安全检查：确保文件在上传目录内（resolve 消解 ../；加分隔符防同前缀目录绕过，如 uploads_evil/）
    if (!filePath.startsWith(path.resolve(UPLOAD_DIR) + path.sep)) {
      return false
    }
```

- [ ] **Step 2: 验证**

Run: `pnpm --filter backend exec tsc --noEmit -p .`
Expected: 编译通过

- [ ] **Step 3: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/middleware/upload.ts
git commit -m "fix(upload): harden path traversal check with separator + resolve"
```

---

### Task 6: 搜索移除 content 列 ILIKE 分支

**Files:**
- Modify: `apps/backend/src/services/articleService.ts:46-52`（getArticles 的 search 分支）

背景：`content` 存 TipTap HTML，`ILIKE '%kw%'` 无索引全表扫且会匹配标签/属性产生噪音。短期只搜 title+excerpt；tsvector+GIN 属后续优化，不在本计划。

- [ ] **Step 1: 实现**

```ts
    if (search) {
      // content 是 TipTap HTML：ILIKE 会匹配标签/属性且无索引全表扫，只搜 title + excerpt
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { excerpt: { contains: search, mode: 'insensitive' } },
      ]
    }
```

- [ ] **Step 2: 运行时验证**

Run: `curl -s 'http://localhost:3001/api/articles?search=<某篇文章标题关键词>' | head -c 300`
Expected: 命中该文章；用只出现在正文的词搜索则不再命中（行为变化符合预期）

- [ ] **Step 3: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/services/articleService.ts
git commit -m "perf(search): drop unindexed ILIKE over HTML content column"
```

---

### Task 7: 移除 sort='popular' 假语义

**Files:**
- Modify: `apps/backend/src/schemas/articleSchema.ts:34`
- Modify: `apps/backend/src/services/articleService.ts:56-61`

背景：`popular` 实际按 `updatedAt` 排序，语义与名称不符；前端从未使用（已 grep 确认零命中），直接从 enum 移除而非实现热度信号（YAGNI）。

- [ ] **Step 1: 确认无使用方**

Run: `grep -rn "popular" apps/frontend/src packages/shared/src --include="*.ts*"`
Expected: 无命中

- [ ] **Step 2: 实现**

`articleSchema.ts:34`：

```ts
  sort: z.enum(['latest', 'oldest']).optional().default('latest'),
```

`articleService.ts` 的 orderBy 分支删掉 popular：

```ts
    let orderBy: Prisma.ArticleOrderByWithRelationInput = { createdAt: 'desc' }
    if (sort === 'oldest') {
      orderBy = { createdAt: 'asc' }
    }
```

- [ ] **Step 3: 验证**

Run: `pnpm --filter backend exec tsc --noEmit -p . && pnpm --filter backend test`
Expected: 编译通过，全部测试 PASS；`curl -s 'http://localhost:3001/api/articles?sort=popular'` 返回 400 Validation Error

- [ ] **Step 4: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/schemas/articleSchema.ts apps/backend/src/services/articleService.ts
git commit -m "refactor(api): remove misleading sort=popular (was updatedAt)"
```

---

### Task 8: Thought 表补复合索引

**Files:**
- Modify: `packages/database/prisma/schema.prisma`（Thought model 索引块）
- Create: migration（prisma migrate dev 自动生成）

背景：`getThoughts` 主查询 `WHERE published = true ORDER BY createdAt DESC`，现有 `@@index([published])` + `@@index([createdAt])` 两个单列索引无法同时覆盖。对齐 Article 已有的复合索引模式；`@@index([createdAt])` 保留（admin scope 无 published 过滤的排序仍用它），单列 `@@index([published])` 被复合索引前缀覆盖、删除。

- [ ] **Step 1: 改 schema**

Thought model 的索引块改为：

```prisma
  @@index([authorId])
  // 列表主查询路径：WHERE published ORDER BY createdAt（对齐 Article 的复合索引模式）
  @@index([published, createdAt])
  @@index([createdAt])
```

- [ ] **Step 2: 生成并应用 migration**

Run: `pnpm --filter backend exec prisma migrate dev --name thought-published-createdat-index`
Expected: 生成 `packages/database/prisma/migrations/<ts>_thought_published_createdat_index/migration.sql`，内容为 DROP 旧单列 published 索引 + CREATE 复合索引；应用到 Neon 成功

- [ ] **Step 3: 验证**

Run: `pnpm --filter backend test && curl -s 'http://localhost:3001/api/thoughts?limit=5' | head -c 200`
Expected: 测试 PASS，thoughts 列表正常返回

- [ ] **Step 4: Commit（待用户确认后执行）**

```bash
git add packages/database/prisma/schema.prisma packages/database/prisma/migrations
git commit -m "perf(db): composite index for thought published+createdAt query path"
```

---

### Task 9: albums 接入 visibility 模块

**Files:**
- Modify: `apps/backend/src/services/albumService.ts:15-66`（getPublishedAlbums → getAlbums(scope)、getAlbumById 换 scope 参数）
- Modify: `apps/backend/src/controllers/albumController.ts:16-32`（public reads 派生 scope）、`:129-136`（getAdminAlbumById 传 'admin'）
- Modify: `apps/backend/src/routes/albums.ts:9-10`（public GET 挂 optionalAuth）

**Interfaces:**
- Consumes: `visibilityWhere(scope)` / `Scope`（`../lib/visibility`）、`optionalAuth`（`../middleware/auth`）
- Produces: `albumService.getAlbums(scope: Scope = 'public')`、`albumService.getAlbumById(id: string, scope: Scope = 'public')`；`includeUnpublished` 布尔参数消灭

背景：albums 是唯一未走 visibility 单一事实源的内容读取路径（P1 收口遗漏）。行为对齐 articles/thoughts：匿名只见已发布，admin 带 token 在公开路由可预览未发布。

- [ ] **Step 1: service 层改造**

```ts
import { visibilityWhere, Scope } from '../lib/visibility'
```

```ts
  async getAlbums(scope: Scope = 'public') {
    const albums = await prisma.album.findMany({
      where: { ...visibilityWhere(scope) },
      orderBy: { sortOrder: 'asc' },
      include: {
        ...coverPhotoInclude,
        _count: {
          select: { photos: true },
        },
        photos: {
          orderBy: { sortOrder: 'asc' },
          take: 6,
          select: {
            id: true,
            url: true,
            width: true,
            height: true,
          },
        },
      },
    })

    return albums.map((album) => ({
      ...mapCoverImage(album),
      photoCount: album._count.photos,
      previewPhotos: album.photos,
      _count: undefined,
      photos: undefined,
    }))
  }

  async getAlbumById(id: string, scope: Scope = 'public') {
    const album = await prisma.album.findFirst({
      where: { id, ...visibilityWhere(scope) },
      include: {
        ...coverPhotoInclude,
        photos: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    })

    if (!album) {
      throw new NotFoundError('Album')
    }

    return mapCoverImage(album)
  }
```

（`findUnique` → `findFirst`：published 过滤进 where 后不再是唯一键查询；未发布对 public 一律 404，行为不变）

- [ ] **Step 2: controller 层派生 scope（对齐 articleController 模式）**

```ts
import { Scope } from '../lib/visibility'
```

```ts
  async getAlbums(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const scope: Scope = req.user?.role === 'ADMIN' ? 'admin' : 'public'
      const albums = await albumService.getAlbums(scope)
      sendSuccess(res, albums, 'Albums retrieved successfully')
    } catch (error) {
      next(error)
    }
  }

  async getAlbumById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const scope: Scope = req.user?.role === 'ADMIN' ? 'admin' : 'public'
      const album = await albumService.getAlbumById(req.params.id, scope)
      sendSuccess(res, album, 'Album retrieved successfully')
    } catch (error) {
      next(error)
    }
  }
```

`getAdminAlbumById` 中 `albumService.getAlbumById(req.params.id, true)` → `albumService.getAlbumById(req.params.id, 'admin')`。

- [ ] **Step 3: 路由挂 optionalAuth**

`routes/albums.ts`：

```ts
import { authMiddleware, requireRole, optionalAuth } from '../middleware/auth'
```

```ts
// Public reads (optionalAuth: admin token → admin scope 可见未发布；匿名 → public)
router.get('/', optionalAuth, albumController.getAlbums.bind(albumController))
router.get('/:id', optionalAuth, albumController.getAlbumById.bind(albumController))
```

- [ ] **Step 4: 清理孤儿并验证**

Run: `grep -rn "getPublishedAlbums\|includeUnpublished" apps/backend/src`
Expected: 无命中（旧名字全部消灭）

Run: `pnpm --filter backend exec tsc --noEmit -p . && pnpm --filter backend test`
Expected: 编译通过，全部 PASS

运行时：`curl -s http://localhost:3001/api/albums | head -c 200` 只含已发布；带 admin token 的同请求包含未发布 album。

- [ ] **Step 5: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/services/albumService.ts apps/backend/src/controllers/albumController.ts apps/backend/src/routes/albums.ts
git commit -m "refactor(albums): route reads through visibility scope (close P1 gap)"
```

---

### Task 10: addPhotos 批量写入合并为单次往返

**Files:**
- Modify: `apps/backend/src/services/albumService.ts`（addPhotos，改造后行号约 115-140）

背景：`Promise.all(N × prisma.photo.create)` = N 次到新加坡 Neon 的网络往返。Prisma 5.22 的 `createManyAndReturn`（PostgreSQL 支持，返回记录且保持输入顺序）一次往返完成。

- [ ] **Step 1: 实现**

```ts
  async addPhotos(
    albumId: string,
    files: Express.Multer.File[],
    imageSizes: Array<{ width: number; height: number }>
  ) {
    const album = await prisma.album.findUnique({ where: { id: albumId } })
    if (!album) {
      throw new NotFoundError('Album')
    }

    // createManyAndReturn：单次往返批量插入（此前是 N 次 create 并发，N 张图 = N 次 Neon 往返）
    const photos = await prisma.photo.createManyAndReturn({
      data: files.map((file, i) => ({
        albumId,
        url: `/uploads/${file.filename}`,
        width: imageSizes[i]?.width ?? null,
        height: imageSizes[i]?.height ?? null,
      })),
    })

    return photos
  }
```

- [ ] **Step 2: 验证**

Run: `pnpm --filter backend exec tsc --noEmit -p .`
Expected: 编译通过（若报 createManyAndReturn 不存在，先跑 `pnpm --filter database db:generate` 重新生成 client）

运行时：admin 后台向任一相册上传 2+ 张图片，确认返回照片列表且相册页正常显示。

- [ ] **Step 3: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/services/albumService.ts
git commit -m "perf(albums): batch photo inserts with createManyAndReturn"
```

---

### Task 11: ADMIN_EMAILS 移出启动必填 env

**Files:**
- Modify: `apps/backend/src/index.ts:24`

背景：RBAC 已 DB 驱动，运行时代码不再读 `ADMIN_EMAILS`（仅 scripts/init-admin、reset-admin、backfill-admin-role 使用，它们各自有缺失报错）。从 fail-fast 必填清单移除，避免误导「运行时依赖白名单」。

- [ ] **Step 1: 实现**

```ts
// ADMIN_EMAILS 不在此列：运行时 RBAC 走 DB role，该变量仅 scripts/（init/reset/backfill-admin）使用
const requiredEnvs = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET']
```

- [ ] **Step 2: 验证**

Run: `grep -rn "ADMIN_EMAILS" apps/backend/src --include="*.ts" | grep -v scripts/ | grep -v adminEmails.ts`
Expected: 无命中（运行时代码确实不依赖）；`pnpm --filter backend exec tsc --noEmit -p .` 通过

注意：`utils/adminEmails.ts` 仍被 `scripts/backfill-admin-role.ts` 使用，**不是孤儿，不删**。

- [ ] **Step 3: Commit（待用户确认后执行）**

```bash
git add apps/backend/src/index.ts
git commit -m "chore(config): ADMIN_EMAILS no longer required at boot (scripts-only)"
```

---

### Task 12: useAdminList 迁移到 TanStack Query

**Files:**
- Modify: `apps/frontend/src/hooks/useAdminList.ts`（整体重写内部实现）

**Interfaces:**
- Consumes: `useQuery/useMutation/useQueryClient`（`@tanstack/react-query`，已安装）、`api`（`@/lib/api`）、`useToast`
- Produces: 返回形状严格不变 `{ items, isLoading, pendingId, handleDelete, handleTogglePublish }`，`UseAdminListOptions` 不变——3 个使用方页面（AdminArticles/AdminThoughts/AdminPhotography）零改动

背景：公开侧 5 个 hooks 已迁 TanStack Query，admin 侧仍是手写 useState+useEffect，与 Query 缓存割裂：admin 删除/发布后公开页的缓存不失效。迁移后 mutation 成功时同步更新 admin 列表缓存并 invalidate 对应公开 key（`itemEndpoint` '/articles' → 公开 queryKey 根 'articles'，与 useArticles 的 `['articles', ...]` 前缀匹配）。

- [ ] **Step 1: 重写实现**

```ts
import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'

interface DeleteConfig {
  confirmMessage: string
  successMessage: string
  errorMessage: string
}

interface TogglePublishConfig {
  successMessage: (published: boolean) => string
  errorMessage: string
}

interface UseAdminListOptions<T> {
  /** 列表请求地址，例如 '/articles?limit=100' */
  listEndpoint: string
  /** 单条操作（删除/发布）的资源前缀，例如 '/articles' */
  itemEndpoint: string
  /** 从 axios response.data 中取出列表项（调用方按各自响应形状自行断言） */
  getItems: (responseData: unknown) => T[]
  fetchErrorMessage: string
  delete: DeleteConfig
  togglePublish?: TogglePublishConfig
}

export function useAdminList<T extends { id: string; published?: boolean }>(
  options: UseAdminListOptions<T>
) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [pendingId, setPendingId] = useState<string | null>(null)

  const queryKey = ['admin-list', options.listEndpoint]
  // itemEndpoint '/articles' → 公开缓存 key 根 'articles'（匹配 useArticles 等的 queryKey 前缀）
  const publicKeyRoot = options.itemEndpoint.replace(/^\//, '')

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await api.get(options.listEndpoint)
      return options.getItems(response.data)
    },
  })

  useEffect(() => {
    if (query.error) {
      toast.error(query.error instanceof Error ? query.error.message : options.fetchErrorMessage)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.error])

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`${options.itemEndpoint}/${id}`),
    onSuccess: (_res, id) => {
      queryClient.setQueryData<T[]>(queryKey, (prev) => prev?.filter((item) => item.id !== id))
      queryClient.invalidateQueries({ queryKey: [publicKeyRoot] })
      toast.success(options.delete.successMessage)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : options.delete.errorMessage)
    },
    onSettled: () => setPendingId(null),
  })

  const togglePublishMutation = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) =>
      api.put(`${options.itemEndpoint}/${id}`, { published: !published }),
    onSuccess: (_res, { id, published }) => {
      queryClient.setQueryData<T[]>(queryKey, (prev) =>
        prev?.map((item) => (item.id === id ? { ...item, published: !published } : item))
      )
      queryClient.invalidateQueries({ queryKey: [publicKeyRoot] })
      toast.success(options.togglePublish!.successMessage(published))
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : options.togglePublish!.errorMessage)
    },
    onSettled: () => setPendingId(null),
  })

  const handleDelete = async (id: string) => {
    if (pendingId) return
    if (!confirm(options.delete.confirmMessage)) return
    setPendingId(id)
    deleteMutation.mutate(id)
  }

  const handleTogglePublish = async (id: string, published: boolean) => {
    if (!options.togglePublish) return
    if (pendingId) return
    setPendingId(id)
    togglePublishMutation.mutate({ id, published })
  }

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    pendingId,
    handleDelete,
    handleTogglePublish,
  }
}
```

- [ ] **Step 2: 编译与 lint**

Run: `pnpm --filter frontend type-check && pnpm --filter frontend lint`
Expected: 均通过

- [ ] **Step 3: 运行时验证（admin↔公开缓存联动是本任务的验收点）**

`pnpm dev`，admin 登录：
1. `/admin/articles` 列表正常加载
2. 取消发布一篇已发布文章 → toast 成功、列表行状态翻转
3. **不刷新页面**直接访问 `/articles` 公开列表 → 该文章消失（invalidateQueries 生效，旧实现下会看到 stale 数据）
4. `/admin/thoughts`、`/admin/photography` 删除/发布操作各抽验一次

- [ ] **Step 4: Commit（待用户确认后执行）**

```bash
git add apps/frontend/src/hooks/useAdminList.ts
git commit -m "refactor(admin): migrate useAdminList to TanStack Query with public cache invalidation"
```

---

### Task 13: 全量验证收尾

**Files:** 无新改动

- [ ] **Step 1: CI 同款四道门控**

Run: `pnpm type-check && pnpm lint && pnpm build && pnpm --filter backend test`
Expected: 全部通过，测试 22 个 PASS

- [ ] **Step 2: 运行时冒烟（对照审查报告的 4 个必修项逐一确认）**

`pnpm dev`：
1. F-1：登出后旧 refreshToken 调 /api/auth/refresh → 401
2. F-2：GET /api/articles/:id 响应无 comments 数组
3. F-3：读者编辑评论为 3 条链接 → 评论从页面消失（进 PENDING），admin 后台评论管理可见
4. F-4：对 PENDING 评论回复 → 400
5. 公开页 Home/Articles/Detail/Thoughts/Photography 全部正常渲染

- [ ] **Step 3: 汇总报告，征求用户对全部 commits 的确认**
