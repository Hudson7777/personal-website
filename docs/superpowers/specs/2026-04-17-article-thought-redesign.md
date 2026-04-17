# Article & Thought 数据结构重设计

**日期**: 2026-04-17
**状态**: 待实现

---

## 背景与目标

当前 `Article` 模型用 `category` 字段区分所有内容类型，`thoughts` 只是其中一个 category 值，导致：
- Thoughts 和 Articles 在 Admin 中混在同一个列表，没有独立入口
- Tags 用逗号分隔字符串存储（非关系表），无法规范管理
- 两种内容形态差异很大（文章需要标题/封面/分类，随想只需正文），强行共用一张表语义混乱

**目标**：将 Thought 拆分为独立模型，Article 保留并清理，Tag 改为全局关系表，两种内容共享同一个标签池。

**设计原则**：着眼长期发展，接受一次性迁移成本，不为短期便利性妥协。

---

## 数据模型

### Tag（全局共享标签池）

```prisma
model Tag {
  id          String       @id @default(cuid())
  name        String       @unique   // 显示名，如 "AI"
  slug        String       @unique   // URL 友好，如 "ai"
  color       String?                // 可选，十六进制色值，如 "#8BA888"
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  articles    ArticleTag[]
  thoughts    ThoughtTag[]
}
```

### Article（重设计）

相比现有模型的变化：
- 移除 `tags String`（逗号字符串），改为 `tags ArticleTag[]` 关系
- 新增 `readTime Int?`（写入时计算，单位：分钟）
- 新增 `sortOrder Int @default(0)`（未来支持手动排序）
- `category` 枚举值移除 `thoughts`，在 Zod schema 层维护（不用数据库枚举，方便加分类无需 migration）

```prisma
model Article {
  id          String       @id @default(cuid())
  title       String
  content     String       // TipTap JSON string
  category    String       // 'ai' | 'history' | 'investment' | ... (可扩展，Zod 层校验)
  excerpt     String?
  coverImage  String?
  readTime    Int?         // 分钟，创建/更新时计算
  published   Boolean      @default(false)
  sortOrder   Int          @default(0)
  author      User         @relation(fields: [authorId], references: [id], onDelete: Cascade)
  authorId    String
  tags        ArticleTag[]
  comments    Comment[]
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  @@index([authorId])
  @@index([category])
  @@index([published])
}

model ArticleTag {
  articleId   String
  tagId       String
  article     Article      @relation(fields: [articleId], references: [id], onDelete: Cascade)
  tag         Tag          @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([articleId, tagId])
  @@index([tagId])
}
```

### Thought（新建）

```prisma
model Thought {
  id          String       @id @default(cuid())
  content     String       // 必填，TipTap JSON string
  title       String?      // 可选
  excerpt     String?      // 可选，用于列表预览（无则截取 content 前 80 字）
  published   Boolean      @default(false)
  author      User         @relation(fields: [authorId], references: [id], onDelete: Cascade)
  authorId    String
  tags        ThoughtTag[]
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  @@index([authorId])
  @@index([published])
  @@index([createdAt])
}

model ThoughtTag {
  thoughtId   String
  tagId       String
  thought     Thought      @relation(fields: [thoughtId], references: [id], onDelete: Cascade)
  tag         Tag          @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([thoughtId, tagId])
  @@index([tagId])
}
```

### User 模型变更

新增 `thoughts Thought[]` 关联字段。

### 废弃模型

现有孤立的 `Category` 模型和旧 `Tag` 模型（无关联关系）直接删除，由新设计替代。

---

## 后端 API

### `/api/articles` 变化

- `createArticleSchema` / `updateArticleSchema`：`tags` 字段从 `z.string()` 改为 `z.array(z.string())`（传 Tag ID 数组）；`category` 枚举移除 `thoughts`
- 响应中 `tags` 字段从字符串数组改为 `Tag[]`（含 id/name/slug/color）
- service 层：创建/更新时用 `set` 操作同步 ArticleTag 关联

### `/api/thoughts`（新增）

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/api/thoughts` | 获取已发布 thoughts，支持 tagSlug 筛选、分页 | 无 |
| GET | `/api/thoughts/:id` | 获取单条 thought（含 tags） | 无 |
| POST | `/api/thoughts` | 创建 thought | 需要 |
| PUT | `/api/thoughts/:id` | 更新 thought | 需要 |
| DELETE | `/api/thoughts/:id` | 删除 thought | 需要 |

**thoughtSchema**：
- `createThoughtSchema`：content（必填）、title（可选）、excerpt（可选）、tagIds（string[] 可选）、published（boolean，default false）
- `updateThoughtSchema`：全部字段可选（partial）

### `/api/tags`（重写）

现有路由已存在但未实际使用，完全重写：

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/api/tags` | 获取所有 tag，含 articleCount 和 thoughtCount | 无 |
| POST | `/api/tags` | 创建 tag（name 自动生成 slug） | 需要 |
| PUT | `/api/tags/:id` | 更新 tag name/color | 需要 |
| DELETE | `/api/tags/:id` | 删除 tag（级联删除 ArticleTag/ThoughtTag） | 需要 |

**slug 生成规则**：name 转小写、空格替换为 `-`、去除非字母数字字符。

---

## 数据迁移

### 迁移脚本：`apps/backend/src/scripts/migrate-thoughts.ts`

执行步骤：
1. 查询所有 `category = 'thoughts'` 的 Article 记录
2. 将每条记录写入 Thought 表（content/title/excerpt/published/authorId/createdAt/updatedAt 原样复制）
3. 解析每条记录的旧 `tags` 字符串（逗号分割），对每个 tag name：
   - 查找已有 Tag（按 name 匹配，大小写不敏感）
   - 不存在则创建（自动生成 slug）
   - 写入 ThoughtTag 关联
4. 迁移完成后**不删除**原 Article 记录（安全起见，人工确认数据正确后再手动清理）
5. 输出迁移报告：迁移数量、创建的 Tag 数量、失败记录

### Article tags 迁移脚本：`apps/backend/src/scripts/migrate-article-tags.ts`

执行步骤：
1. 查询所有 `category != 'thoughts'` 且 `tags != ''` 的 Article 记录
2. 对每条记录的旧 `tags` 字符串（逗号分割）：
   - 查找或创建 Tag 记录
   - 写入 ArticleTag 关联
3. 输出迁移报告

---

## 前端展示页变化

### `/thoughts` 页面（`Thoughts.tsx`）

- 数据源：从 `GET /api/articles?category=thoughts` 改为 `GET /api/thoughts`
- 新增 `useThoughts()` hook，新增 `thoughtService.ts`
- 标签筛选：从硬编码 `PRESET_TAGS` 改为从 `GET /api/tags` 动态加载
- 列表渲染逻辑不变（按年分组 + timeline）
- Thought 无标题时，列表显示 excerpt 或 content 前 80 字

### `/articles` 及分类页

- tags 响应格式变化：从字符串数组改为 Tag 对象数组，前端显示层适配（取 `tag.name` 展示）
- 其余逻辑不变

---

## Admin 管理界面

### AdminLayout 导航

```
Dashboard
Articles        ← 只管理正式文章
Thoughts        ← 独立管理随想（新增）
Photography
Comments
Tags            ← 全局标签管理（新增）
```

`isActive` 逻辑：`/admin/thoughts` 和 `/admin/tags` 用 `startsWith` 匹配。

### AdminArticles 变化

- 移除 `thoughts` category 选项
- tags 输入：从文本框改为多选组件，从 `GET /api/tags` 加载可选项，传 tagIds 数组

### AdminThoughts（新建）

**列表页** `/admin/thoughts`：
- 显示：title（无则显示 content 前 40 字）、tags（彩色 badge）、发布状态、日期
- 操作：编辑、删除（二次确认）、快速切换发布状态

**编辑器** `/admin/thoughts/new` 和 `/admin/thoughts/:id/edit`：
- content（必填，TipTap 编辑器，与 Article 编辑器共用同一套工具栏）
- title（可选，输入框）
- excerpt（可选，textarea）
- tags（混合模式）：
  - 上方展示预设 tag 快选按钮（从 `GET /api/tags` 加载，点击切换选中状态）
  - 下方支持输入新 tag name，回车创建并自动关联
- published toggle

### AdminTags（新建）

**路由**：`/admin/tags`

- 列表：tag name、slug、color 色块、articleCount、thoughtCount
- 操作：编辑（name/color）、删除（显示使用数量，二次确认）
- 新建：name（自动生成 slug）、color（颜色选择器，可选）

---

## 文件变更清单

### 后端

- `packages/database/prisma/schema.prisma` — 删除旧 Tag/Category，新增 Tag/ArticleTag/Thought/ThoughtTag，修改 Article/User
- `apps/backend/src/schemas/articleSchema.ts` — tags 改为 z.array(z.string())，category 移除 thoughts
- `apps/backend/src/schemas/thoughtSchema.ts` — 新建
- `apps/backend/src/schemas/tagSchema.ts` — 新建
- `apps/backend/src/services/articleService.ts` — tags 关系表操作（set/connect）；create/update 时计算 readTime（从 content 提取纯文本，约 300 字/分钟，结果写入 readTime 字段）
- `apps/backend/src/services/thoughtService.ts` — 新建
- `apps/backend/src/services/tagService.ts` — 新建（重写现有空实现）
- `apps/backend/src/controllers/thoughtController.ts` — 新建
- `apps/backend/src/controllers/tagController.ts` — 新建（重写）
- `apps/backend/src/routes/thoughts.ts` — 新建
- `apps/backend/src/routes/tags.ts` — 重写
- `apps/backend/src/index.ts` — 注册 thoughts 路由
- `apps/backend/src/scripts/migrate-thoughts.ts` — 新建迁移脚本
- `apps/backend/src/scripts/migrate-article-tags.ts` — 新建迁移脚本

### 前端（展示）

- `apps/frontend/src/services/thoughtService.ts` — 新建
- `apps/frontend/src/services/articleService.ts` — tags 类型适配（Tag 对象数组）
- `apps/frontend/src/hooks/useThoughts.ts` — 新建
- `apps/frontend/src/hooks/useTags.ts` — 新建
- `apps/frontend/src/pages/Thoughts.tsx` — 数据源切换，标签动态加载
- `apps/frontend/src/data/mockArticles.ts` — ArticleCategory 类型移除 thoughts
- `apps/frontend/src/App.tsx` — 新增 /admin/thoughts 和 /admin/tags 路由

### 前端（Admin）

- `apps/frontend/src/pages/AdminThoughts.tsx` — 新建（列表页）
- `apps/frontend/src/pages/AdminThoughtEditor.tsx` — 新建（编辑器）
- `apps/frontend/src/pages/AdminTags.tsx` — 新建
- `apps/frontend/src/pages/AdminArticleEditor.tsx` — tags 输入改为多选，移除 thoughts 选项
- `apps/frontend/src/components/AdminLayout.tsx` — 新增 Thoughts/Tags 导航入口

---

## 现有代码库约定（实现时遵循）

- 后端响应格式：`sendSuccess` / `sendError` / `sendPaginated`（`utils/response.ts`）
- 错误类：`NotFoundError` / `ValidationError`（`utils/errors.ts`）
- 认证：`authMiddleware` + `adminMiddleware`（`middleware/auth.ts`）
- 路由注册：`apps/backend/src/index.ts`
- 前端 API 调用：`@/lib/api`（axios，自动注入 JWT）
- 前端 hook 模式：参考 `useAlbums.ts`
- 前端 Admin 页面模式：参考 `AdminPhotography.tsx`

---

## 不在本次范围内

- Article 编辑器 UI 的视觉重设计
- Thought 详情页样式改动（路由和数据源切换即可）
- 评论系统扩展到 Thought（Comment 模型目前只关联 Article）
- 全文搜索跨 Article + Thought
- Tag 页面（公开的按标签聚合页）
