# 对象存储迁移方案（应对 Railway Volume 删除）

> 状态：待执行（计划单独 session 完成）。
> 背景：2026-06-10 Railway 免费版提示 "This volume is scheduled to be deleted soon as per our data retention policy."

## 1. 风险评估（2026-06-10 实测）

**当前数据安全：零风险。**

- 核心数据（User/Article/Thought/Comment/Tag/Album/Photo 记录）全部在 Neon PostgreSQL，与 Railway volume 无关。
- Volume 上只可能有 `/uploads/` 用户上传文件。已实测查询生产库：**Article.coverImage、Article.content、Photo.url、User.avatar、Thought.content 中引用 `/uploads/` 的记录数为 0**。volume 被删不丢失任何站点依赖的数据。
- 文章封面已改为仓库内静态资源 `/covers/`（随 Vercel 部署，c7a9116）。

**真正的问题**：上传功能（后台传图、相册照片）的产物落在容器卷上——volume 删除后，新上传的文件在 Railway 重部署时即丢失。这是审计 P1 已知项（用户当时选择暂缓），volume 删除把它从"上线前解决"提前为"恢复上传功能前必须解决"。

## 2. 要不要换部署平台？

**不需要。** 根因不是 Railway，而是"文件写在容器本地盘"——换 Render/Fly.io 的免费层同样有临时盘/卷限制。正解是把文件挪到对象存储，让后端完全无状态；之后 Railway 免费版继续跑无状态 API 没有任何问题（数据库本来就在 Neon）。

## 3. 推荐方案：Cloudflare R2

| 方案 | 免费额度 | 出口流量费 | 接入方式 | 评价 |
|---|---|---|---|---|
| **Cloudflare R2（推荐）** | 10GB 存储 + 每月 100 万次写/1000 万次读 | **0**（这是关键） | S3 兼容 API | 个人站图片场景几乎永久免费 |
| Vercel Blob | 1GB（Hobby） | 计入带宽 | 专有 SDK | 额度小，绑定 Vercel |
| Supabase Storage | 1GB | 2GB/月 | 专有 SDK | 又引入一个平台 |
| AWS S3 | 12 个月限免 | 收费 | S3 API | 到期后有账单风险 |

选 R2：S3 兼容意味着代码用标准 `@aws-sdk/client-s3`，未来随时可换任何 S3 兼容服务，无锁定。

## 4. 实施清单（下次 session 按此执行）

### 4.1 Cloudflare 侧（手动，约 10 分钟）
1. Cloudflare Dashboard → R2 → Create bucket，名称如 `personal-website-uploads`
2. 开公共读：bucket → Settings → Public access → 启用 R2.dev subdomain（得到 `https://pub-<hash>.r2.dev`），或绑定自有域名
3. 创建 API Token（R2 → Manage API Tokens → Object Read & Write，限定到该 bucket），记录 `Access Key ID` / `Secret Access Key` / 账户 `Endpoint`（`https://<account_id>.r2.cloudflarestorage.com`）

### 4.2 代码改动
依赖：`cd apps/backend && pnpm add @aws-sdk/client-s3`

环境变量（Railway + 本地 .env）：
```
STORAGE_DRIVER=r2            # 'local'（默认，开发用）| 'r2'
R2_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET=personal-website-uploads
R2_PUBLIC_BASE_URL=https://pub-<hash>.r2.dev
```

`apps/backend/src/utils/storage.ts`：用以下实现替换 `OSSStorageService` 占位类（接口 `StorageService` 不变）：

```ts
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'

export class R2StorageService implements StorageService {
  private client = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  })
  private bucket = process.env.R2_BUCKET!
  private publicBase = process.env.R2_PUBLIC_BASE_URL!

  async upload(file: Express.Multer.File): Promise<string> {
    const key = `${Date.now()}-${file.originalname}`
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    }))
    return `${this.publicBase}/${key}`
  }

  async delete(url: string): Promise<void> {
    const key = url.split('/').pop()
    if (!key) return
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }

  getUrl(key: string): string {
    return `${this.publicBase}/${key}`
  }
}

export const storageService: StorageService =
  process.env.STORAGE_DRIVER === 'r2' ? new R2StorageService() : new LocalStorageService()
```

接线点（执行时核对）：
- `uploadController` 改为从 storage.ts 导入 `storageService` 单例，不再直接 new LocalStorageService
- `DELETE /api/upload/:filename` 路由按 filename 删——R2 实现里 key 即 filename，行为兼容
- 上传后返回的 URL 是完整 `https://` 地址：`articleSchema` 的 `z.string().url()` 分支直接通过，**无需改校验**
- 前端 CSP `img-src 'self' data: blob: https:` 已允许任意 https 图源，**无需改 vercel.json**
- 环境变量 fail-fast（`index.ts`）：`STORAGE_DRIVER=r2` 时校验 4 个 R2 变量存在

### 4.3 收尾
- 存量文件迁移：**不需要**（已实测库内零 `/uploads/` 引用）
- Railway 删除 volume（或任其按政策删除）
- 验证：后台上传一张图 → 返回 r2.dev URL → 文章封面/相册照片正常显示 → Railway 触发一次重部署后图片仍在
- 同步更新 `.claude/memory/pending_todos.md` 对应条目

## 5. 关联事项（同样待办，见 pending_todos.md）

- Railway 缺 `DIRECT_URL` 环境变量——当前 push 已触发部署，migrate 步骤会失败，**优先级在本迁移之前**
- 管理员密码轮换（git 历史泄露，用户暂缓中）
