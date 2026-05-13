# Photography Tab 设计文档

**日期**: 2026-04-16  
**状态**: 待实现

---

## 概述

为个人网站新增完整的 Photography 功能模块，支持按目的地分组的相册展示，包含前端展示页、album 详情页、照片 lightbox，以及后台管理界面（创建 album、批量上传照片、编辑 caption、拖拽排序）。

---

## 数据模型

### 新增 Prisma Schema

```prisma
model Album {
  id          String    @id @default(cuid())
  title       String                    // 主标题，如 "KYOTO"
  subtitle    String?                   // 副标题，如 "古都的春天"
  location    String                    // 地点，如 "Japan"
  description String?                   // 长文介绍
  coverImage  String?                   // 封面图 URL；指向某张 Photo.url，删除对应 photo 时需同步清空
  date        DateTime                  // 拍摄时间
  published   Boolean   @default(false)
  sortOrder   Int       @default(0)     // 主页面 album 排列顺序
  photos      Photo[]
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([published])
  @@index([sortOrder])
}

model Photo {
  id          String    @id @default(cuid())
  albumId     String
  album       Album     @relation(fields: [albumId], references: [id], onDelete: Cascade)
  url         String                    // 图片存储 URL
  title       String?                   // 照片标题（短）
  caption     String?                   // 照片描述（长）
  width       Int?                      // 原始宽度（上传时提取，masonry 布局用）
  height      Int?                      // 原始高度（上传时提取，masonry 布局用）
  sortOrder   Int       @default(0)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([albumId])
  @@index([albumId, sortOrder])
}
```

**coverImage 一致性**：`Album.coverImage` 存的是某张 `Photo.url`。删除 photo 时，albumService 需检查该 photo 是否是当前封面，若是则将 `coverImage` 置为 null（前端取第一张 photo 兜底）。

---

## 后端 API

所有写操作需要 JWT 认证（复用现有 `authMiddleware` + `adminMiddleware`）。

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/api/albums` | 获取所有已发布 album，含封面图和照片数 | 无 |
| GET | `/api/albums/:id` | 获取单个已发布 album + 全部 photos（按 sortOrder） | 无 |
| POST | `/api/albums` | 创建 album | 需要 |
| PUT | `/api/albums/:id` | 更新 album 信息 | 需要 |
| DELETE | `/api/albums/:id` | 删除 album（cascade 删除所有 photos + 物理文件） | 需要 |
| GET | `/api/admin/albums` | 获取所有 album（含草稿） | 需要 |
| GET | `/api/admin/albums/:id` | 获取单个 album（含草稿，管理编辑用） | 需要 |
| POST | `/api/albums/:id/photos` | 上传照片（multipart/form-data，可批量，上传时提取 width/height） | 需要 |
| PUT | `/api/albums/:albumId/photos/:photoId` | 更新单张照片 title/caption | 需要 |
| DELETE | `/api/albums/:albumId/photos/:photoId` | 删除单张照片（删 DB 记录 + 物理文件，检查并清空悬空封面） | 需要 |
| PUT | `/api/albums/:id/photos/reorder` | 批量更新照片 sortOrder（路由注册须在 `/:photoId` 之前） | 需要 |
| PUT | `/api/albums/:id/cover` | 手动指定封面图 | 需要 |

**图片存储说明**：
- 开发环境：复用现有 multer 逻辑，存入 `public/uploads/`，通过 `express.static` 提供访问
- **上线阻塞项**：Railway 的本地磁盘在重启/重新部署后不持久，生产环境必须迁移到对象存储（如 Cloudflare R2 / AWS S3）后再上线 Photography 功能。本次实现仅覆盖开发验证，上线前需单独处理存储迁移
- 上传时使用 `sharp` 或 `image-size` 提取图片宽高，写入 `Photo.width/height`

**文件清理**：删除 album 或 photo 时，albumService 必须调用现有的 `deleteUploadedFile(filename)` 清理物理文件，与 DB 操作在同一 try/catch 内处理。若物理删除失败，记录 warn 日志但不阻断响应（孤儿文件可接受，数据库记录不能残留）。

**"复用 multer" 的边界**：复用的是 `middleware/upload.ts` 中的 multer 配置，不是 `/api/upload` 公开端点。album 照片上传走独立的认证路由 `POST /api/albums/:id/photos`。

**`GET /api/albums` 响应结构**（列表页需要的字段）：
```json
{
  "success": true,
  "data": [
    {
      "id": "cuid",
      "title": "KYOTO",
      "subtitle": "古都的春天",
      "location": "Japan",
      "description": "三月的京都...",
      "coverImage": "/uploads/xxx.jpg",
      "date": "2024-03-01T00:00:00.000Z",
      "published": true,
      "sortOrder": 0,
      "photoCount": 24,
      "previewPhotos": [
        { "id": "cuid", "url": "/uploads/xxx.jpg", "width": 1200, "height": 800 }
      ]
    }
  ],
  "message": "Albums retrieved successfully"
}
```
`previewPhotos` 返回前 6 张（按 sortOrder），仅含 id/url/width/height，供主列表 masonry 预览使用。`GET /api/albums/:id` 返回完整 album 对象，`photos` 字段包含所有照片的全部字段（id/url/title/caption/width/height/sortOrder）。

**admin 路由挂载方式**：`GET /api/admin/albums` 和 `GET /api/admin/albums/:id` 新增到现有的 `apps/backend/src/routes/admin.ts` 文件中（该文件已全局应用 `authMiddleware + adminMiddleware`，直接在里面加路由即可，无需单独注册）。

---

## 前端页面

### 路由

```
/photography              → Photography.tsx（主列表页）
/photography/:albumId     → AlbumDetail.tsx（详情页）
```

在 `App.tsx` 中新增 `/photography/:albumId` 路由。

### 页面 1：/photography 主列表

**文件**: `apps/frontend/src/pages/Photography.tsx`（完全重写，不再使用 CategoryPage）

**布局**:
- 页面顶部：标题 + 副标题
- 每个 album 一个 section，纵向连续滚动
- Album section 结构：
  - 标题行：`title` + `subtitle` + 分隔线 + `location · date · N张` + "查看全部 →"
  - 描述文字（`description`，最多 2 行 line-clamp）
  - Masonry 预览：前 6 张照片，3 列 CSS grid，照片按 `width/height` 比例显示
  - 整个预览区可点击，跳转详情页

**交互**:
- Album section 滚动进入视口时 fade + slide-up（复用现有 `reveal` class）
- 预览区 hover：整体 `translateY(-2px)` + shadow 加深，cursor pointer
- 点击跳转 `/photography/:albumId`

**数据**: 新增 `useAlbums()` hook，调用 `GET /api/albums`

### 页面 2：/photography/:albumId 详情页

**文件**: `apps/frontend/src/pages/AlbumDetail.tsx`（新建）

**布局**:
- Hero 区（全宽，高度 40vh）：
  - 背景：封面图 + 深色渐变遮罩（`linear-gradient(to top, rgba(28,43,30,0.8), transparent)`）
  - 无封面图时用 sage 渐变兜底
  - 左上角返回按钮 `← Photography`
  - 底部：`location · date · N PHOTOS` + `title`（大字）+ `subtitle`
- 介绍文字区（`description`，有则展示）
- 完整 masonry 照片墙：3 列 CSS grid，全部 photos
- 点击单张照片：全屏 lightbox

**返回导航**：优先 `useNavigate(-1)`；若无站内历史（`window.history.length <= 1`），fallback 到 `navigate('/photography')`。

**Lightbox**:
- 复用现有 `@radix-ui/react-dialog`（已有依赖，自带 focus trap / ESC / scroll lock / aria）
- 全屏展示，左右箭头切换（键盘 ← → 支持）
- 底部显示 `title` + `caption`（有则显示）
- 实现为独立组件 `PhotoLightbox.tsx`，接收 `photos[]` + `initialIndex`

**数据**: 新增 `useAlbum(id)` hook，调用 `GET /api/albums/:id`

**页面切换动画**: 列表→详情 `slide-up`，详情→列表 `slide-down`（通过 `location.state` 区分方向）

---

## 管理界面

### 路由

```
/admin/photography              → AdminPhotography.tsx（album 列表）
/admin/photography/new          → AdminAlbumEditor.tsx（新建）
/admin/photography/:id/edit     → AdminAlbumEditor.tsx（编辑）
/admin/photography/:id/photos   → AdminAlbumPhotos.tsx（照片管理）
```

在 AdminLayout 导航中新增 "Photography" 入口，激活判断改为 `pathname.startsWith('/admin/photography')`（现有精确匹配逻辑不支持嵌套路由高亮）。

### 界面 1：AdminPhotography.tsx（Album 列表）

- 每行显示：封面缩略图 + title/subtitle + location + date + 照片数 + 发布状态 badge
- 操作：编辑（→ editor）、管理照片（→ photos）、删除（二次确认）
- 顶部"+ 新建 Album"按钮

### 界面 2：AdminAlbumEditor.tsx（新建/编辑 Album）

表单字段：
- `title`（必填）
- `subtitle`（选填）
- `location`（必填）
- `date`（必填，date picker）
- `description`（选填，textarea）
- `published`（toggle）

新建调用 `POST /api/albums`，编辑调用 `GET /api/admin/albums/:id` 加载草稿数据，保存调用 `PUT /api/albums/:id`。

### 界面 3：AdminAlbumPhotos.tsx（照片管理）

- 顶部：拖拽上传区（`react-dropzone`），支持多选，显示上传进度
- 照片网格：每张卡片含缩略图 + title input + caption input + 删除按钮 + 拖拽排序 handle
- 拖拽排序：使用 `@dnd-kit/core` + `@dnd-kit/sortable`
- 排序变更后调用 `PUT /api/albums/:id/photos/reorder`
- 封面图：第一张自动作为封面，支持点击任意一张"设为封面"（调用 `PUT /api/albums/:id/cover`）

---

## 旧 photography 文章分类处理

现有 Article 模型中 `category = 'photography'` 的文章（如果有）与新 Album/Photo 模型并存，不做迁移。`/photography` 路由完全由新模块接管，旧 photography 文章通过 `/articles?category=photography` 仍可访问，但不在导航中展示。AdminDashboard 的文章管理中 photography 分类可保留或隐藏（本次不处理）。

---

## 新增依赖

| 包 | 用途 | 是否已有 |
|----|------|---------|
| `react-dropzone` | 拖拽上传区 | 无，需安装 |
| `@dnd-kit/core` + `@dnd-kit/sortable` | 照片拖拽排序 | 无，需安装 |
| `image-size` 或 `sharp` | 上传时提取图片宽高 | 无，需安装（后端） |

---

## 文件变更清单

### 后端
- `packages/database/prisma/schema.prisma` — 新增 Album、Photo model
- `apps/backend/src/routes/albums.ts` — 新增路由（注意 `/reorder` 在 `/:photoId` 之前注册）
- `apps/backend/src/controllers/albumController.ts` — 新增控制器
- `apps/backend/src/services/albumService.ts` — 新增业务逻辑（含文件清理、coverImage 一致性）
- `apps/backend/src/schemas/albumSchema.ts` — Zod 验证 schema
- `apps/backend/src/index.ts` — 注册 albums 路由（**注意：入口是 index.ts，不是 routes/index.ts**）

### 前端（展示）
- `apps/frontend/src/pages/Photography.tsx` — 重写
- `apps/frontend/src/pages/AlbumDetail.tsx` — 新建
- `apps/frontend/src/components/PhotoLightbox.tsx` — 新建（基于 Radix Dialog）
- `apps/frontend/src/hooks/useAlbums.ts` — 新建
- `apps/frontend/src/services/albumService.ts` — 新建
- `apps/frontend/src/App.tsx` — 新增 `/photography/:albumId` 路由

### 前端（管理）
- `apps/frontend/src/pages/AdminPhotography.tsx` — 新建
- `apps/frontend/src/pages/AdminAlbumEditor.tsx` — 新建
- `apps/frontend/src/pages/AdminAlbumPhotos.tsx` — 新建
- `apps/frontend/src/components/AdminLayout.tsx` — 新增导航入口，修复嵌套路由高亮

### SEO
- `apps/backend/src/controllers/seoController.ts` — sitemap 新增 album 详情页 URL

---

## 视觉风格规范

### 配色系统（来自 tailwind.config.js）

```
background:     #F5F7F5   // 页面底色，barely-there sage tint
foreground:     #1C2B1E   // 主文字，deep moss
accent:         #8BA888   // 主强调色，sage green
muted:          #EEF3EE   // 次级背景
muted-foreground: #6B7D6C // 次级文字
border:         #DDE8DD   // 边框

sage 渐变兜底（无封面图时）：
  linear-gradient(160deg, #1C2B1E 0%, #304330 40%, #6E9070 80%, #9DC49D 100%)
```

### 动画（来自 tailwind.config.js keyframes）

- `fade-in`：opacity 0→1，1s cubic-bezier(0.4,0,0.2,1)
- `slide-up`：translateY(24px)→0 + opacity 0→1，1s cubic-bezier(0.4,0,0.2,1)
- `slide-down`：translateY(-20px)→0 + opacity 0→1，1s cubic-bezier(0.4,0,0.2,1)
- `scale-in`：scale(0.93)→1 + opacity 0→1，1s cubic-bezier(0.4,0,0.2,1)
- transition duration：fast=150ms，base=220ms，slow=350ms

页面切换：列表→详情用 `animate-slide-up`，详情→返回列表用 `animate-slide-down`，通过 `location.state.direction` 区分。

### 现有 reveal 动画

`reveal` class 由 `useScrollReveal` hook 驱动，元素进入视口时自动添加 `revealed` class 触发动画。Photography 主列表每个 album section 加 `reveal` class 即可复用。

### 布局尺寸

- 页面最大宽度：`max-w-4xl mx-auto`（与其他页面一致）
- 内边距：`px-4 sm:px-6 lg:px-8`
- Hero 区高度：`40vh`，最小高度 `min-h-[280px]`
- Masonry 预览网格：3列，`gap-1`（4px）
- 详情页照片墙：3列，`gap-1.5`（6px）
- Album section 间距：`mb-16`

### 关键交互细节

**主列表预览区 hover 效果：**
```css
transition: transform 220ms, box-shadow 220ms
hover: translateY(-2px), shadow-md → shadow-lg
cursor: pointer
```

**Album 标题行结构：**
```
[TITLE 大写粗体] [subtitle 细体 accent色] [---分隔线---] [location · MM.YYYY · N张] [查看全部 →]
```

**Hero 区文字层叠（从下到上）：**
```
location · date · N PHOTOS  // text-xs text-white/60 tracking-widest
TITLE                        // text-4xl font-black text-white tracking-widest
subtitle                     // text-sm text-white/80
```

**Lightbox 结构：**
- 使用 `@radix-ui/react-dialog`，Dialog.Content 设为全屏 `fixed inset-0`
- 背景：`bg-black/95`
- 照片：`max-h-[85vh] max-w-[90vw] object-contain`
- 左右箭头：绝对定位在两侧，`w-12 h-12 rounded-full bg-white/10 hover:bg-white/20`
- 底部信息栏：title（白色）+ caption（白色/70）
- 关闭按钮：右上角 `✕`

---

## 现有代码库约定（实现时必须遵循）

### 后端约定

- **响应格式**：统一使用 `sendSuccess(res, data, message)` / `sendError(res, error, message, statusCode)` / `sendPaginated()`，来自 `utils/response.ts`
- **错误类**：`NotFoundError`、`ValidationError`、`AppError` 等，来自 `utils/errors.ts`，throw 后由全局 error handler 处理
- **认证中间件**：`authMiddleware`（验证 JWT）+ `adminMiddleware`（验证 admin 权限），来自 `middleware/auth.ts`
- **路由注册**：在 `apps/backend/src/index.ts` 中 `app.use('/api/albums', albumsRouter)` 和 `app.use('/api/admin', adminRouter)`（albums admin 路由挂在已有的 adminRouter 下）
- **Zod schema**：所有请求体必须用 Zod schema 验证，`.parse()` 抛出的 ZodError 由全局 handler 格式化
- **文件删除**：`deleteUploadedFile(filename)` 来自 `middleware/upload.ts`，传入文件名（不含路径）

### 前端约定

- **API 调用**：使用 `apps/frontend/src/lib/api.ts` 的 axios 实例，自动注入 JWT token
- **Hook 模式**：参考 `hooks/useArticles.ts`，useState + useEffect，返回 `{ data, isLoading, error }`
- **Service 模式**：参考 `services/articleService.ts`，class 实例，方法返回 typed data
- **样式**：Tailwind CSS，使用 `cn()` 工具函数合并 class（来自 `lib/utils.ts`）
- **Toast 通知**：`useToast()` hook，`toast.success()` / `toast.error()`
- **Admin 页面模式**：参考 `AdminArticles.tsx`，直接用 `api.get/post/put/delete`，不经过 service 层

### App.tsx 路由修改

现有 `/photography/:id` 指向 `ArticleDetail`，需改为 `AlbumDetail`：
```tsx
// 删除：
<Route path="/photography/:id" element={<ArticleDetail />} />
// 新增：
<Route path="/photography/:albumId" element={<AlbumDetail />} />
```

---

## 项目开发原则

- **优先可维护性和可扩展性**，不以快速上线为由走捷径
- 数据模型设计时主动考虑常见扩展字段（title/subtitle/description/caption/sortOrder/published 是内容类模型标配）
- 遇到"复用现有模型 vs 新建合适模型"，选后者

---

## 不在本次范围内

- 照片 EXIF 数据读取
- 地图展示
- 照片标签/搜索
- 生产环境对象存储迁移（上线前必须单独处理）
