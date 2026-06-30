# Personal Website 架构演进实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把当前「单作者本地站」平滑演进为「部署公共云 · 大量读者可注册/评论/互动 · 内容编辑权限永远只有单一管理员」的产品，同时把对抗性审查中对未来有意义的结构性缺陷一并修复。

**Architecture:** 保留现有健康骨架（controller/service/schema 分层、Prisma+Neon、JWT 认证、复合索引、StorageService 抽象接缝），替换 4 块撑不到未来的临时件（env 白名单授权、散落的可见性逻辑、本地磁盘存储、IP 全局限流），并新增 4 面与「读者进来」强相关的承重墙（读者身份与角色、反滥用限流、评论审核、邮件通知）。横切逻辑（尤其可见性）收进单一策略层，从结构上消灭草稿越权这一类 bug。

**Tech Stack:** Express 4 + Prisma 5 + Neon PostgreSQL + Zod（后端）；React 18 + Vite + zustand + TanStack Query（前端）；jsonwebtoken + bcryptjs；Cloudflare R2 / S3（对象存储）；Resend / SES（邮件）；Sentry + pino（可观测）。

## Global Constraints

- 编辑权限永远只有 ADMIN：读者（READER 角色）只能注册/登录/评论/互动，**不能**创建或编辑任何内容（Article/Thought/Album）。
- 不删功能：评论系统等"看似冗余"的设计是为多用户预留，保留并补全，不得移除。
- 每个阶段结束必须功能可用、可独立测试、可部署；不留半成品分支。
- 后端写操作统一走 AppError 体系（`utils/errors.ts`），禁止裸 `throw new Error()`。
- 公开读取一律默认只返回 `published=true` 内容；草稿仅在显式 admin 上下文可见。绝不信任客户端传入的 `published` 参数作为放行依据。
- 所有改动遵循现有分层与命名；TDD 优先；频繁小步提交。
- TypeScript strict（前后端均已开启），新增代码零 `any`（除非对接第三方无类型库并注释说明）。
- **保持"终端/脚本写内容"链路可用（关键）**：用户日常通过终端登录（admin 邮箱+密码，密码在 `~/.claude/secrets.env`）→ Bearer accessToken → `POST /api/thoughts`（或 `/api/articles`）创建内容。所有改动必须保证：① `authMiddleware` 始终接受 `Authorization: Bearer <token>` 请求头（即便 P8 引入 cookie 会话，cookie 与 Bearer 并存，不得移除 Bearer 支持）；② admin 账号在 P2 角色化后仍为 `role=ADMIN` 且能登录、能写；③ P0.1 轮换 `ADMIN_PASSWORD` 后必须同步更新 `~/.claude/secrets.env`，否则该链路登录失败。

## 阶段依赖关系（DAG）

```
P0 加固 ──→ P1 横切收口 ──→ P2 身份与角色 ──┬─→ P3 评论开放+审核
                                            ├─→ P4 反滥用限流（也依赖 P0 的 trust proxy）
                                            └─→ P5 邮件通知
P0 ──→ P6 对象存储/无状态（相对独立，P0 后即可）
P0 ──→ P7 可观测 + CI（相对独立，任何时候）
P2 ──→ P8 前端数据层 + 部署拓扑（cookie 会话部分依赖 P2 的 token 设计）
```

执行建议顺序：**P0 → P1 → P2 → P3 → P4 → P5 → P6 → P7 → P8**。P6/P7 可与 P3–P5 并行（不同子系统、无共享状态）。

---

# Phase 0 · 加固与稳定化（解锁后续一切的前置）

**目标：** 修掉会阻断演进的实现缺陷——凭据泄露、refresh 崩溃、生产登录失败、反代限流失效、部署文档漂移。这些不做，后面身份/读者体系无从谈起。

### Task 0.1: 凭据轮换 + 移除硬编码密码 + 清理 git 历史

**Files:**
- Modify: `apps/backend/src/scripts/init-admin.ts:11`
- Modify: `apps/backend/src/index.ts:22-30`（启动校验增强）
- Delete from git: `apps/backend/.env.production`
- Modify: `.gitignore`
- Modify: `apps/backend/.env.example`（改纯占位符）

- [ ] **Step 1: 移除 init-admin.ts 的密码 fallback**

```ts
// init-admin.ts:11 — 改为缺失即报错，不留真实密码兜底
const adminPassword = process.env.ADMIN_PASSWORD
if (!adminPassword) {
  console.error('❌ ADMIN_PASSWORD environment variable is required')
  process.exit(1)
}
```

- [ ] **Step 2: 启动期校验 secret 强度，拒绝占位符**

```ts
// index.ts — 在 requiredEnvs 检查之后追加
const weakSecrets = ['JWT_SECRET', 'JWT_REFRESH_SECRET'].filter(k => {
  const v = process.env[k] || ''
  return v.length < 32 || /your-|changeme|secret-key/i.test(v)
})
if (process.env.NODE_ENV === 'production' && weakSecrets.length > 0) {
  console.error(`❌ Weak/placeholder secrets: ${weakSecrets.join(', ')}`)
  process.exit(1)
}
```

- [ ] **Step 3: 从 git 移除 .env.production 并忽略**

```bash
git rm --cached apps/backend/.env.production
printf '\napps/backend/.env.production\n' >> .gitignore
# .env.example 里把 ADMIN_PASSWORD/真实邮箱替换为占位符
```

- [ ] **Step 4: 轮换密钥（手动 + 文档化）**

人工操作（不可脚本化）：在 Neon/Railway 控制台轮换 `JWT_SECRET`、`JWT_REFRESH_SECRET`，修改 `ADMIN_PASSWORD`；如确认 `DATABASE_URL` 曾以真实值进过历史则一并轮换 DB 凭据（审查结论：历史中 DB_URL/JWT_SECRET 均为占位符，仅 ADMIN_PASSWORD+邮箱泄露，故 DB 可不轮换但需复核）。用 BFG / `git filter-repo` 清理历史中的 `.env.production` 后强推。**⚠️ 改完 ADMIN_PASSWORD 必须同步更新 `~/.claude/secrets.env` 里的 `BLOG_ADMIN_PASSWORD`**，否则用户"终端加 thought/article"的登录步骤会失败。

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "security: remove hardcoded admin password, scrub env.production, enforce secret strength"
```

### Task 0.2: 修复 JWT refresh 重签崩溃

**Files:**
- Modify: `apps/backend/src/controllers/authController.ts:78-84`
- Test: `apps/backend/src/__tests__/auth.refresh.test.ts`（新建）

**Interfaces:**
- Consumes: `verifyRefreshToken(token): TokenPayload | null`、`generateAccessToken({id,email}): string`

- [ ] **Step 1: 写失败测试**

```ts
// auth.refresh.test.ts
import { generateRefreshToken, verifyRefreshToken, generateAccessToken } from '../utils/jwt'
test('refresh 重签不抛错', () => {
  const rt = generateRefreshToken({ id: 'u1', email: 'a@b.com' })
  const payload = verifyRefreshToken(rt)!
  const { id, email } = payload
  expect(() => generateAccessToken({ id, email })).not.toThrow()
})
```

- [ ] **Step 2: 运行确认失败**（当前 refresh 传整个 payload 含 exp）：`pnpm --filter backend test auth.refresh` → 现状会因 "Bad options.expiresIn" 抛错。

- [ ] **Step 3: 修复 refresh，只取需要字段**

```ts
// authController.ts refresh()
const payload = verifyRefreshToken(refreshToken)
if (!payload) return sendError(res, 'Unauthorized', 'Invalid refresh token', 401)
const accessToken = generateAccessToken({ id: payload.id, email: payload.email })
```

- [ ] **Step 4: 运行测试通过 + 提交**

```bash
pnpm --filter backend test auth.refresh && git commit -am "fix: strip iat/exp before re-signing access token in refresh"
```

### Task 0.3: 设置 trust proxy（反代后取真实 IP）

**Files:** Modify `apps/backend/src/index.ts`（在 `const app = express()` 之后、限流之前）

- [ ] **Step 1: 加 trust proxy（Railway 单跳，勿用 true）**

```ts
app.set('trust proxy', 1)
```

- [ ] **Step 2: 验证** 部署后请求日志 `req.ip` 为客户端真实 IP；限流分桶按真实 IP；无 `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`。提交。

### Task 0.4: 修复生产环境管理员登录（统一 API base）

**Files:** Modify `apps/frontend/src/stores/auth.ts:36,90`

- [ ] **Step 1: login/refresh 改用 axios 实例而非原生 fetch**

```ts
// auth.ts — 顶部 import api from '@/lib/api'
// login:
const { data: res } = await api.post('/auth/login', { email, password })
const { user, accessToken, refreshToken } = res.data
// refresh:
const { data } = await api.post('/auth/refresh', { refreshToken })
get().setAccessToken(data.data.accessToken)
```

- [ ] **Step 2: 验证** 用设置了 `VITE_API_URL` 的构建产物（`vite build` + preview）跑登录，确认请求打到 Railway 而非被 Vercel rewrite 成 HTML。补一条 E2E（见 P7）。提交。

### Task 0.5: 部署文档环境变量对齐 + 健康检查留待 P7

**Files:** Modify `RAILWAY_SETUP.md`、`DEPLOYMENT.md`、`DEPLOYMENT_CHECKLIST.md`、`QUICK_START_DEPLOYMENT.md`

- [ ] **Step 1: 三份文档的环境变量清单补齐**：加入 `JWT_REFRESH_SECRET`、`ADMIN_EMAILS`、`ADMIN_PASSWORD`、`DIRECT_URL`（Neon 非 pooler 直连串，注明仅供 migrate）；统一 `JWT_EXPIRES_IN=30m`（删除 7d 的矛盾表述）；`DATABASE_URL` 注明需带 `?pgbouncer=true`。提交。

**Phase 0 验收：** refresh 不再 500；生产可登录；限流按真实 IP；仓库无明文凭据；按文档可一次性部署成功。

---

# Phase 1 · 横切逻辑收口（可见性策略 + 错误体系）

**目标：** 把"只返回已发布内容"这条横切逻辑从各 service 散写收进**单一策略层**，从结构上消灭草稿越权（审查 C-2 一类）；统一错误码语义。这是后续所有内容读取的地基。

### Task 1.1: 可见性策略模块（单一事实源）

**Files:**
- Create: `apps/backend/src/lib/visibility.ts`
- Test: `apps/backend/src/__tests__/visibility.test.ts`

**Interfaces:**
- Produces: `type Scope = 'public' | 'admin'`；`visibilityWhere(scope: Scope): { published?: boolean }`

- [ ] **Step 1: 写测试**

```ts
import { visibilityWhere } from '../lib/visibility'
test('public scope 强制 published', () => {
  expect(visibilityWhere('public')).toEqual({ published: true })
})
test('admin scope 不加可见性限制', () => {
  expect(visibilityWhere('admin')).toEqual({})
})
```

- [ ] **Step 2: 实现**

```ts
// lib/visibility.ts
export type Scope = 'public' | 'admin'
/** 公开 scope 一律只放行已发布内容；admin scope 无限制。所有内容读取必须经此函数。 */
export function visibilityWhere(scope: Scope): { published?: boolean } {
  return scope === 'public' ? { published: true } : {}
}
```

- [ ] **Step 3: 测试通过 + 提交**

### Task 1.2: 所有内容读取接入可见性策略 + 修 z.coerce.boolean

**Files:**
- Modify: `apps/backend/src/services/articleService.ts`（getArticles / getArticleById）
- Modify: `apps/backend/src/services/thoughtService.ts`（getThoughts）
- Modify: `apps/backend/src/services/commentService.ts`（getCommentsByArticleId）
- Modify: `apps/backend/src/controllers/{article,thought,comment}Controller.ts`（传 scope）
- Modify: `apps/backend/src/schemas/articleSchema.ts:32`、`thoughtSchema.ts`（published 解析）

**Interfaces:**
- Produces: service 读取方法签名增加 `scope: Scope` 参数（默认 `'public'`）

- [ ] **Step 1: 写测试（最关键的回归防护）**

```ts
test('public 列表不返回草稿', async () => {
  const { articles } = await articleService.getArticles({ page:1, limit:50 }, 'public')
  expect(articles.every(a => a.published)).toBe(true)
})
test('public 详情读草稿抛 NotFound', async () => {
  await expect(articleService.getArticleById(draftId, 'public')).rejects.toThrow('Article')
})
test('admin 详情可读草稿', async () => {
  const a = await articleService.getArticleById(draftId, 'admin')
  expect(a.id).toBe(draftId)
})
```

- [ ] **Step 2: getArticles 接入**

```ts
// articleService.getArticles(query, scope: Scope = 'public')
const where: any = { ...visibilityWhere(scope) }
if (scope === 'admin' && query.published !== undefined) where.published = query.published
if (query.category) where.category = query.category
// ... search 等保持
```

- [ ] **Step 3: getArticleById 接入（公开读草稿 → NotFound）**

```ts
async getArticleById(id: string, scope: Scope = 'public') {
  const article = await prisma.article.findFirst({
    where: { id, ...visibilityWhere(scope) },
    include: { /* 现有 include */ },
  })
  if (!article) throw new NotFoundError('Article')
  return mapArticleTags(article)
}
```

- [ ] **Step 4: thoughtService.getThoughts 同样接入**（列表此前漏过滤）。

- [ ] **Step 5: 评论读取绑定文章可见性**

```ts
// commentService.getCommentsByArticleId(articleId, scope: Scope = 'public')
const article = await prisma.article.findFirst({ where: { id: articleId, ...visibilityWhere(scope) } })
if (!article) throw new NotFoundError('Article') // 公开时草稿评论不可枚举
// ... 其余建树逻辑不变
```

- [ ] **Step 6: controller 传 scope**：公开 controller 传 `'public'`；将来 admin 专用读取端点（P2 后）传 `'admin'`。当前 admin 读草稿走的是同一 controller + 认证后判定，过渡期可在 controller 内 `const scope = req.user && isAdminEmail(req.user.email) ? 'admin' : 'public'`（P2 后替换为 role 判定）。

- [ ] **Step 7: 修 published 解析（z.coerce.boolean 陷阱）**

```ts
// articleSchema.ts / thoughtSchema.ts
published: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
```

- [ ] **Step 8: 全部测试通过 + 提交** `git commit -am "fix: centralize visibility policy, close draft leak (C-2), fix published coercion"`

### Task 1.3: 错误体系对齐（评论 service + 文章 P2025 + limit 校验）

**Files:**
- Modify: `apps/backend/src/services/commentService.ts`（裸 Error → AppError）
- Modify: `apps/backend/src/services/articleService.ts`（update/delete 捕获 P2025）
- Modify: `apps/backend/src/controllers/articleController.ts:93`（relatedArticles limit 校验）
- Modify: `apps/backend/src/utils/errors.ts`（确认有 ForbiddenError，无则补）

- [ ] **Step 1: 确认/补 ForbiddenError**

```ts
// utils/errors.ts
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') { super(message, 403, 'Forbidden') }
}
```

- [ ] **Step 2: commentService 替换裸 Error**

```ts
// 例：
if (!comment || comment.deletedAt) throw new NotFoundError('Comment')
if (comment.authorId !== userId) throw new ForbiddenError('You can only edit your own comments')
if (!article) throw new NotFoundError('Article')
```

- [ ] **Step 3: articleService update/delete 捕获 P2025**（对齐 thoughtService 做法）

```ts
try { /* update/delete */ } catch (e:any) { if (e?.code==='P2025') throw new NotFoundError('Article'); throw e }
```

- [ ] **Step 4: relatedArticles limit 用 zod 校验**

```ts
const limit = z.coerce.number().int().positive().max(20).catch(3).parse(req.query.limit)
```

- [ ] **Step 5: 测试（404/403 状态码） + 提交**

**Phase 1 验收：** 任意公开端点（含裸 API）无法读到草稿或草稿评论；`?published=false` 行为正确；评论错误返回 403/404 而非 500。

---

# Phase 2 · 身份与角色（承重墙 1）

**目标：** 把 env 白名单授权替换为 DB 驱动的角色模型；开放读者注册；JWT 携带 role + tokenVersion 支持即时吊销。这是"读者进来"的根。

### Task 2.1: User.role 模型 + tokenVersion + emailVerified

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create migration: `packages/database/prisma/migrations/<ts>_user_role_tokenversion/migration.sql`

- [ ] **Step 1: schema 加字段**

```prisma
enum UserRole {
  READER
  ADMIN
}
model User {
  // ... 现有字段
  role          UserRole @default(READER)
  tokenVersion  Int      @default(0)   // 自增即吊销该用户所有旧 token
  emailVerified Boolean  @default(false)
  @@index([role])
}
```

- [ ] **Step 2: 生成迁移**（开发用 dev，生产用 deploy）

```bash
cd apps/backend && pnpm prisma migrate dev --name user_role_tokenversion
```

- [ ] **Step 3: 回填脚本：把 ADMIN_EMAILS 中的现有用户置为 ADMIN + emailVerified**

```ts
// scripts/backfill-admin-role.ts
const emails = getAdminEmails()
await prisma.user.updateMany({ where: { email: { in: emails } }, data: { role: 'ADMIN', emailVerified: true } })
```

- [ ] **Step 4: 运行回填 + 提交**

### Task 2.2: 基于角色的授权中间件（替换 isAdminEmail）

**Files:**
- Modify: `apps/backend/src/utils/jwt.ts`（TokenPayload 加 role、tokenVersion）
- Modify: `apps/backend/src/middleware/auth.ts`（authMiddleware 查 DB 校验 tokenVersion；新增 requireRole）
- Modify: 所有 `adminMiddleware` 使用点（routes/admin、articles、thoughts、albums、upload）

**Interfaces:**
- Produces: `TokenPayload = { id, email, role: UserRole, tokenVersion: number }`；`requireRole(role: UserRole): RequestHandler`

- [ ] **Step 1: TokenPayload 扩展 + 签发带 role/tokenVersion**

```ts
export interface TokenPayload { id: string; email: string; role: 'READER'|'ADMIN'; tokenVersion: number }
// 登录/注册签发时带上 user.role, user.tokenVersion
```

- [ ] **Step 2: authMiddleware 校验用户现存 + tokenVersion 匹配**

```ts
export const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return sendError(res, 'Unauthorized', 'No token provided', 401)
  const payload = verifyAccessToken(token)
  if (!payload) return sendError(res, 'Unauthorized', 'Invalid token', 401)
  const user = await prisma.user.findUnique({ where: { id: payload.id }, select: { id:true,email:true,role:true,tokenVersion:true } })
  if (!user || user.tokenVersion !== payload.tokenVersion) return sendError(res,'Unauthorized','Session expired',401)
  req.user = user
  next()
}
```

- [ ] **Step 3: requireRole 替换 adminMiddleware**

```ts
export const requireRole = (role: 'READER'|'ADMIN'): RequestHandler => (req, res, next) =>
  req.user?.role === role || (role === 'READER' && req.user) ? next() : sendError(res,'Forbidden','Insufficient permissions',403)
// 全部内容写路由：authMiddleware, requireRole('ADMIN')
// isAdminEmail 仅保留给 init/seed 的 bootstrap，不再用于请求授权
```

- [ ] **Step 4: scope 判定改用 role**（替换 P1 Task1.2 Step6 的过渡逻辑）：`const scope = req.user?.role === 'ADMIN' ? 'admin' : 'public'`。

- [ ] **Step 5: 测试（READER token 访问写接口 → 403；ADMIN → 通过；改 tokenVersion 后旧 token 失效） + 提交**

### Task 2.3: 读者注册接口

**Files:**
- Create: `apps/backend/src/schemas/authSchema.ts`（registerSchema）
- Modify: `apps/backend/src/controllers/authController.ts`（register）
- Modify: `apps/backend/src/services/userService.ts`（createReader）
- Modify: `apps/backend/src/routes/auth.ts`（POST /register，挂 authLimiter）

**Interfaces:**
- Produces: `POST /api/auth/register { email, password, name } → { user, accessToken, refreshToken }`（role 强制 READER，emailVerified=false）

- [ ] **Step 1: registerSchema**

```ts
export const registerSchema = z.object({
  email: z.string().email().transform(e => e.toLowerCase().trim()),
  password: z.string().min(8).max(72), // bcrypt 上限 72 字节
  name: z.string().min(1).max(50).trim(),
})
```

- [ ] **Step 2: userService.createReader（唯一约束冲突 → ConflictError）**

```ts
async createReader(data: {email:string;password:string;name:string}) {
  const hash = await bcryptjs.hash(data.password, 12)
  try {
    return await prisma.user.create({ data: { ...data, password: hash, role: 'READER' }, select: profileSelect })
  } catch (e:any) { if (e?.code==='P2002') throw new ConflictError('Email already registered'); throw e }
}
```

- [ ] **Step 3: authController.register（签发 token，role=READER）+ 路由挂载（authLimiter）+ 测试 + 提交**

### Task 2.4: 登录兼容 reader/admin + 邮箱规范化 + 时序抹平

**Files:** Modify `apps/backend/src/controllers/authController.ts`（login）、`apps/backend/src/utils/adminEmails.ts`

- [ ] **Step 1: login 去掉 isAdminEmail 前置门**（改为：任何注册用户都能登录，权限由 role 决定；登录成功签发带 role 的 token）。
- [ ] **Step 2: 邮箱统一 `toLowerCase().trim()` 比对；用户不存在分支也跑一次 dummy bcrypt.compare 抹平时序**

```ts
const user = await userService.findByEmail(email.toLowerCase().trim())
const hash = user?.password ?? '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidin'
const ok = await bcryptjs.compare(password, hash)
if (!user || !ok) return sendError(res, 'Unauthorized', 'Invalid credentials', 401)
```

- [ ] **Step 3: 测试 + 提交**

### Task 2.5: 即时吊销（logout / 改密自增 tokenVersion）

**Files:** Modify `authController.ts`（logout、changePassword 新增）、`userService.ts`

- [ ] **Step 1: logout 自增 tokenVersion**（真正失效旧 token，不再是 no-op）

```ts
async logout(req, res) {
  await prisma.user.update({ where: { id: req.user!.id }, data: { tokenVersion: { increment: 1 } } })
  sendSuccess(res, {}, 'Logout successful')
}
// 需把 logout 挂到 authMiddleware 之后
```

- [ ] **Step 2: refresh 也校验 user 存在 + tokenVersion**（与 authMiddleware 一致）。
- [ ] **Step 3: 测试（logout 后旧 access/refresh 均失效）+ 提交**

**Phase 2 验收：** 读者可注册/登录；READER 无法触碰任何编辑接口；ADMIN 编辑权限正常；logout/改密即时吊销旧会话；env 白名单不再参与请求授权（仅 bootstrap）。

---

# Phase 3 · 评论开放 + 审核（承重墙 3）

**目标：** 读者可评论；管理员可审核；评论可见性绑定文章可见性 + 审核状态。

### Task 3.1: Comment 审核状态模型

**Files:** Modify `schema.prisma`（Comment 加 status）+ migration

- [ ] **Step 1: schema**

```prisma
enum CommentStatus {
  VISIBLE
  PENDING   // 待审（可配置：读者评论默认 PENDING 或 VISIBLE）
  HIDDEN    // 管理员隐藏
  SPAM
}
model Comment {
  // ... 现有字段 + deletedAt 保留
  status CommentStatus @default(VISIBLE)
  @@index([articleId, status])
}
```

- [ ] **Step 2: migrate + 提交**

### Task 3.2: 读者评论创建 + ownership 编辑/删除

**Files:** Modify `routes/comments.ts`（create 改 requireRole('READER') 兼容 ADMIN）、`commentService.ts`、`commentController.ts`

- [ ] **Step 1:** 评论创建放行任意登录用户（READER/ADMIN）；新评论 status 默认按配置（建议先 VISIBLE，垃圾问题出现后再切 PENDING）。
- [ ] **Step 2:** 编辑/删除：作者本人或 ADMIN（`comment.authorId === req.user.id || req.user.role === 'ADMIN'`）。
- [ ] **Step 3:** 创建时校验文章 `published=true`（读者不能给草稿评论）。测试 + 提交。

### Task 3.3: 评论读取过滤（可见性 + 状态）

**Files:** Modify `commentService.getCommentsByArticleId`

- [ ] **Step 1:** 公开读取只返回 `status='VISIBLE' AND deletedAt IS NULL`（仍保留软删占位以维持回复链，逻辑沿用）；admin scope 返回全部含 PENDING/HIDDEN/SPAM。测试 + 提交。

### Task 3.4: 审核后台接口

**Files:** Modify `routes/admin.ts`、`adminController.ts`、`adminService.ts`

**Interfaces:**
- Produces: `GET /api/admin/comments?status=PENDING`、`PATCH /api/admin/comments/:id { status }`、`DELETE /api/admin/comments/:id`（软删）

- [ ] **Step 1:** 列表支持 status 过滤 + 分页 clamp（limit max 100, page>=1）。
- [ ] **Step 2:** 改状态接口（VISIBLE/HIDDEN/SPAM）。测试 + 提交。

### Task 3.5: 前端读者评论 UI + 审核页

**Files:** Modify `apps/frontend/src/pages/ArticleDetail.tsx`、`components/CommentForm.tsx`、`pages/AdminComments.tsx`

- [ ] **Step 1:** 未登录读者看到"登录后评论"入口（跳转读者登录/注册）；登录读者可提交。
- [ ] **Step 2:** AdminComments 页支持按状态筛选 + 改状态操作。E2E 补用例。提交。

**Phase 3 验收：** 读者登录后可评论；草稿无评论入口；管理员可隐藏/标记垃圾；公开只见 VISIBLE 评论。

---

# Phase 4 · 反滥用 / 按身份限流（承重墙 2）

**目标：** 公网 + 读者内容 = 必有垃圾与机器人。限流从"按 IP 全局桶"升级为"按身份 + 行为配额"。

### Task 4.1: 分层限流（IP + 身份）

**Files:** Modify `apps/backend/src/index.ts`、Create `apps/backend/src/middleware/rateLimits.ts`

- [ ] **Step 1: 按身份/IP 复合 key（trust proxy 已在 P0 设好）**

```ts
// rateLimits.ts
import rateLimit from 'express-rate-limit'
const keyByUserOrIp = (req:any) => req.user?.id ? `u:${req.user.id}` : `ip:${req.ip}`
export const commentLimiter = rateLimit({ windowMs: 60_000, max: 5, keyGenerator: keyByUserOrIp, standardHeaders:true, legacyHeaders:false })
export const registerLimiter = rateLimit({ windowMs: 15*60_000, max: 5, keyGenerator: (req:any)=>`ip:${req.ip}` })
```

- [ ] **Step 2:** 评论创建挂 commentLimiter（注意挂在 authMiddleware 之后，req.user 才有值）；注册挂 registerLimiter。测试 + 提交。

### Task 4.2: 评论内容反垃圾

**Files:** Modify `schemas/commentSchema.ts`、Create `apps/backend/src/lib/antispam.ts`

- [ ] **Step 1: commentSchema 加固**

```ts
content: z.string().trim().min(1).max(5000),
parentId: z.string().cuid().optional(),
```

- [ ] **Step 2: 简单启发式**（链接数上限、全大写/重复字符比例、可选 honeypot 字段）。命中 → status=PENDING 或 SPAM。测试 + 提交。

- [ ] **Step 3（可选）:** 注册/评论接入 Cloudflare Turnstile / hCaptcha（无障碍友好）。

**Phase 4 验收：** 单用户/IP 评论频率受限；垃圾内容进 PENDING/SPAM 不直接公开；注册防刷。

---

# Phase 5 · 邮件 / 通知（承重墙 4）

**目标：** 注册验证 + 评论通知，读者留存的基础设施。

### Task 5.1: 邮件服务抽象

**Files:** Create `apps/backend/src/services/emailService.ts`（接口 + Resend/SES 实现 + dev 控制台实现）

**Interfaces:**
- Produces: `emailService.send({ to, subject, html }): Promise<void>`；工厂按 `EMAIL_PROVIDER` env 选择实现（参考现有 StorageService 工厂模式）。

- [ ] **Step 1:** 接口 + dev（console）实现 + Resend 实现 + 工厂。测试（dev 实现）+ 提交。

### Task 5.2: 注册邮箱验证流

**Files:** Modify `schema.prisma`（VerificationToken 模型）、`authController.ts`（verify-email）、`routes/auth.ts`

- [ ] **Step 1:** 注册后生成一次性 token 入库 + 发验证邮件；`GET/POST /api/auth/verify-email?token=` 置 `emailVerified=true`。可配置"未验证不能评论"。测试 + 提交。

### Task 5.3: 评论通知

**Files:** Modify `commentService.createComment`

- [ ] **Step 1:** 新评论 → 通知管理员；回复 → 通知父评论作者（异步、失败不阻断主流程，best-effort + 日志）。测试 + 提交。

**Phase 5 验收：** 注册收到验证邮件；评论触发通知；邮件失败不影响主请求。

---

# Phase 6 · 对象存储 / 后端无状态

**目标：** 用现有 StorageService 接缝把上传迁到 R2/S3，后端无状态；顺带修上传健壮性。

### Task 6.1: 实现并接入 R2/S3 存储

**Files:** Modify `apps/backend/src/utils/storage.ts`、`middleware/upload.ts`（改 memoryStorage）、`uploadService.ts`、`albumController.ts`

- [ ] **Step 1:** multer 改 `memoryStorage()`（让 `file.buffer` 可用，修复 storage.ts 既有 bug）。
- [ ] **Step 2:** 实现 `R2StorageService implements StorageService`（@aws-sdk/client-s3，R2 兼容 S3 API）：upload 用 `file.buffer` + uuid key；getUrl 返回公共/签名 URL；delete。
- [ ] **Step 3:** `getStorageService()` 工厂按 `STORAGE_TYPE` 返回 R2/local。调用方（upload、album addPhotos/delete）改走 `storageService`。测试 + 提交。

### Task 6.2: 上传健壮性（事务 + 孤儿清理 + magic-byte + uuid）

**Files:** Modify `albumController.ts`、`albumService.addPhotos`、`middleware/upload.ts`

- [ ] **Step 1:** 文件名/ key 用 `crypto.randomUUID()`（消除碰撞覆盖）。
- [ ] **Step 2:** `sizeOf` 包 try/catch，失败置 null 或拒绝并清理已上传对象；magic-byte 用 `file-type` 校验真实图片。
- [ ] **Step 3:** `addPhotos` 包 `prisma.$transaction`；DB 失败时删除本批已上传对象。测试 + 提交。

### Task 6.3: 存量文件迁移

- [ ] **Step 1:** 一次性脚本：把现有 `/uploads` 文件上传到 R2，更新 Photo.url / coverImage。验证后提交。

**Phase 6 验收：** 上传走对象存储；后端可重启/多实例无文件丢失；上传失败不留孤儿；伪造图片被拒。

---

# Phase 7 · 可观测性 + CI

**目标：** 看得见错误、拦得住配置漂移。

### Task 7.1: 结构化日志 + request id
**Files:** Modify `index.ts`，引入 `pino` + `pino-http`，替换 console.log 请求日志。提交。

### Task 7.2: Sentry（前后端）
**Files:** Modify `apps/backend/src/index.ts`（Sentry init + error handler 前置）、`apps/frontend/src/main.tsx`。DSN 走 env。提交。

### Task 7.3: DB-aware 健康检查
**Files:** Modify `index.ts`：`/api/health` 改为 `await prisma.$queryRaw\`SELECT 1\`` 成功才 200（liveness 与 readiness 可拆）。提交。

### Task 7.4: GitHub Actions CI
**Files:** Create `.github/workflows/ci.yml`

- [ ] **Step 1:** PR 触发：`pnpm install --frozen-lockfile` → `pnpm type-check` → `pnpm lint` → `pnpm build` → `prisma migrate diff` 检查 schema↔migration 漂移 → 前端 `pnpm test:e2e`（smoke）。提交。

**Phase 7 验收：** 错误进 Sentry；健康检查反映 DB 状态；PR 自动拦截类型/lint/构建/迁移漂移。

---

# Phase 8 · 前端数据层 + 部署拓扑

**目标：** 消灭手写 hook 的竞态；收敛部署为单 origin + httpOnly cookie。

### Task 8.1: TanStack Query 替换手写数据 hook
**Files:** Modify `apps/frontend/src/hooks/*`、`main.tsx`（QueryClientProvider）

- [ ] **Step 1:** 引入 `@tanstack/react-query`；将 useArticle/useArticles/useThoughts/useAlbum/useAlbums 改为 `useQuery`（自带取消/去重/缓存/loading/error），删除手写 useEffect+useState 竞态代码。E2E 回归 + 提交。

### Task 8.2: 单 origin + httpOnly cookie 会话
**Files:** Modify `vercel.json`（rewrite `/api/*` → Railway）、后端 cookie 签发、前端去掉 localStorage token

- [ ] **Step 1:** Vercel rewrite 代理 `/api` 到 Railway（同源），免 CORS。
- [ ] **Step 2:** 后端 refresh/access 改 httpOnly + Secure + SameSite=Lax cookie（依赖 P2 token 设计）；前端不再存 localStorage（消除 XSS 盗 token 面）。**⚠️ authMiddleware 必须同时保留 `Authorization: Bearer` 头鉴权**（cookie 给浏览器、Bearer 给 CLI/脚本，二者并存），以免打断用户"终端加 thought/article"的脚本链路。E2E 登录/刷新回归 + 提交。

### Task 8.3: ErrorBoundary 路由复位 + ScrollToTop 拆分
**Files:** Modify `components/ErrorBoundary.tsx`、`components/ScrollToTop.tsx`、`App.tsx`

- [ ] **Step 1:** ErrorBoundary 用 `key={location.pathname}` 复位 + 对用户显示通用文案（detail 仅 console/Sentry）。
- [ ] **Step 2:** 新增路由滚动复位组件（监听 pathname → `scrollTo(0,0)`），与"回到顶部"按钮职责分离。提交。

### Task 8.4: Admin 文章编辑器状态机修复
**Files:** Modify `apps/frontend/src/pages/AdminArticleEditor.tsx`

- [ ] **Step 1:** 发布状态单一事实源（按钮读 `published` 状态或移除侧栏 toggle 二选一）。
- [ ] **Step 2:** 转草稿若原为已发布则二次确认；保存前校验 `editor.isEmpty`，初始 content 改空串。
- [ ] **Step 3:** 发布开关改 `<button role="switch" aria-checked>`（a11y）；PhotoLightbox 补 `Dialog.Title` + 按钮 aria-label。E2E + 提交。

**Phase 8 验收：** 切页面无陈旧数据/竞态；单 origin 免 CORS；token 不在 localStorage；编辑器发布语义正确；关键 a11y 修复。

---

## 跨阶段：保留不动的健康骨架（勿重构）

- controller/service/schema/routes 分层结构。
- Prisma + Neon + 现有复合索引（`[published,createdAt]`、`[category,published,createdAt]`）。
- JWT 认证骨架（access+refresh）——只在其上叠加 role/tokenVersion，不推倒。
- StorageService 抽象接缝（P6 正经实现它，方向本就对）。
- DOMPurify 前端净化（P 未列但建议后端写入时也 sanitize 一次做纵深防御，可并入 P3/P6 任一）。

## Self-Review 备注

- 覆盖：审查中"对未来有意义"的项已并入——C-2 草稿越权→P1；refresh/trust proxy/凭据/部署文档→P0；评论错误码/P2025/limit→P1；CSP/用户校验/级联→分散在 P2/P3/P6；孤儿文件/magic-byte/uuid→P6；a11y/编辑器/ErrorBoundary/ScrollToTop→P8；CI/可观测→P7。已"砍"的 multi-author ownership/审计字段按用户设想（单编辑）不纳入。
- 类型一致性：`Scope`、`TokenPayload{role,tokenVersion}`、`requireRole`、`visibilityWhere`、`CommentStatus`、`UserRole`、`StorageService` 在引用处保持同名同签名。
- 占位扫描：核心承重件（visibility、role 中间件、tokenVersion、rate limit、storage、email）均给出真实代码；机械型 CRUD 端点遵循既有模式，未逐一展开五步微步以免噪音。
