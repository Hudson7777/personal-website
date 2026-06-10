# Personal Website — Project Instructions

## Project Overview
个人网站，React 18 + TypeScript + Vite + Tailwind CSS（前端），Express + Zod（后端），Prisma + Neon PostgreSQL（数据库），pnpm + Turborepo monorepo。

Frontend dev server: http://localhost:5173  
Backend API: http://localhost:3001

## 技术栈
- 框架：React 18（前端）、Express 4（后端）
- 构建工具：Vite 5（前端）、tsc（后端）
- Monorepo：pnpm workspaces + Turborepo
- 主要依赖：
  - 路由：react-router-dom 6
  - 状态管理：zustand 4
  - 富文本编辑器：TipTap 2（含代码高亮 lowlight）
  - UI 组件：Radix UI（Dialog、DropdownMenu 等）
  - ORM：Prisma 5
  - 数据库：Neon PostgreSQL（云托管）
  - 验证：Zod
  - 认证：JWT（jsonwebtoken）+ bcryptjs
  - 安全：helmet、express-rate-limit
  - 文件上传：multer
- CSS 方案：Tailwind CSS 3 + @tailwindcss/typography + class-variance-authority
- TypeScript：是（前端 strict: true，后端 strict: true）

## 目录结构
```
apps/
├── frontend/               # React 前端应用
│   └── src/
│       ├── pages/          # 页面组件（路由级别）
│       │   ├── Home.tsx
│       │   ├── Articles.tsx / ArticleDetail.tsx
│       │   ├── History.tsx / Travel.tsx / Photography.tsx / Thoughts.tsx
│       │   ├── CategoryPage.tsx / Search.tsx
│       │   ├── Admin*.tsx  # 后台管理页面
│       │   └── NotFound.tsx
│       ├── components/     # 可复用组件
│       │   ├── Layout.tsx / AdminLayout.tsx
│       │   ├── Hero.tsx / ArticleCard.tsx / ArticleGrid.tsx
│       │   ├── CommentForm.tsx / CommentList.tsx / CommentEditor.tsx
│       │   ├── SEO.tsx / ProtectedRoute.tsx
│       │   └── 通用组件（Button、Card、Badge、Container 等）
│       ├── hooks/          # 自定义 hooks（useArticles、useProfile 等）
│       ├── stores/         # zustand 状态（authStore 等）
│       ├── services/       # API 请求封装（axios）
│       ├── lib/            # 工具函数（utils.ts 含 cn）
│       ├── data/           # 静态数据（mockArticles 等）
│       └── styles/         # 全局样式
└── backend/                # Express 后端
    └── src/
        ├── routes/         # 路由（articles、auth、comments、categories、tags、upload、seo）
        ├── controllers/    # 控制器
        ├── services/       # 业务逻辑
        ├── middleware/     # 中间件（auth、adminMiddleware）
        ├── schemas/        # Zod 验证 schema
        ├── lib/            # 工具（prisma client 等）
        ├── types/          # TypeScript 类型
        └── scripts/        # DB 初始化脚本（seed、init-admin、init-production）

packages/
├── database/               # Prisma schema + 迁移
│   └── prisma/schema.prisma  # 数据模型：User、Article、Comment
└── shared/                 # 前后端共享类型（@shared/* 别名）
```

## 数据模型
- User：id、email、password、name、bio、avatar
- Article：title、content（HTML 字符串，TipTap getHTML() 产出）、category（ai/travel/photography/history/investment）、tags（Tag 关联表，多对多）、excerpt、coverImage、published
- Comment：content、parentId（支持嵌套回复）

## 开发命令
```bash
# 根目录（monorepo）
pnpm dev            # 同时启动前端（:5173）和后端（:3001）
pnpm build          # 构建前后端
pnpm type-check     # 全局类型检查
pnpm lint           # 全局 lint

# 数据库操作（通过根目录）
pnpm db:push        # 推送 schema 到数据库（开发用）
pnpm db:migrate     # 执行迁移
pnpm db:studio      # 打开 Prisma Studio

# 单独运行（切入子目录）
cd apps/backend && pnpm db:seed          # 填充测试数据
cd apps/backend && pnpm db:init-admin    # 初始化管理员账号
```

## 架构说明
- Monorepo 结构：pnpm workspaces + Turborepo 编排构建顺序（backend build 依赖 database build）
- 认证：JWT + bcryptjs，后端 `authMiddleware` + `adminMiddleware` 保护写操作路由
- 内容管理：TipTap 富文本编辑器，内容统一以 HTML 字符串存入数据库（渲染端 DOMPurify 净化）
- 文章分类：ai、travel、photography、history、investment
- 部署：Railway（backend）+ Vercel（frontend），配置见 railway.json 和 vercel.json

## 浏览器交互工作流

### 开发阶段：Monitor + dev server
改代码时必须通过 Monitor 工具持续感知 dev server 状态：
```bash
# 在 Monitor 工具里运行（感知编译错误、HMR 状态）
cd /Users/haoran/Desktop/personal-website && pnpm dev 2>&1 | grep -E --line-buffered "error|Error|warn|ready|hmr|failed"
```
- 每次修改前端代码后，确认 Monitor 没有报编译错误再继续
- 若出现编译错误，优先修复，不跳过

### 验证阶段：Playwright E2E Test
功能改动完成后，必须跑 E2E 测试验证：
```bash
cd /Users/haoran/Desktop/personal-website/apps/frontend && pnpm test:e2e
```
- smoke test 必须全部通过才算完成
- 新功能需要在 `e2e/` 目录补充对应测试用例
- 测试失败时读 `playwright-report/` 目录下的 trace 报告定位问题

### 截图验证
需要直接查看 UI 效果时，使用 Playwright MCP 工具截图（`mcp__playwright__browser_take_screenshot`），dev server 必须已启动。

### 工作流顺序
```
改代码 → Monitor 确认无编译错误 → pnpm test:e2e → （需要时）截图验证
```

## Code Review Policy
开发使用 Claude 模型时，code review 必须使用 GPT 系列（critic-gpt）或同时使用 GPT + Claude 两个模型进行交叉评审。不能只用 critic-claude。

## About the Owner

### 背景
- 00年生人，25届校招生
- 安徽 → 香港（本科，计算机视觉）→ 波士顿（研究生，人机交互）→ 北京（工作）
- ISTP-A，从P向J发展中
- 职业路径：前端 → 数据开发，被动实现全栈梦想

### 性格与价值观
- 无可救药的乐观派，朋友评价"超绝钝感力"
- 坚信工作的目的是为了更快乐地生活
- 理科是工作，文科才是梦想
- 工作原则：永远回复同事消息，不打扰休假中的同事

### 兴趣爱好
- 人文社科：历史、政治、经济、地理、诗词
- 影音游戏：书、电影/剧、即时战略/FPS/RPG/P社/米哈游
- 体育：篮球、足球、F1、UFC、NFL
- 投资：研究股市，有结构化分析习惯（用安全边际等框架思考）
- 摄影、solo旅行、博物馆重度患者
- 每个周末基本都出门探索城市

### 思维方式
- 用投资框架思考职场决策（安全边际、风险量化）
- 重视闭环：不到有明确结果不算完成
- 预期管理：丑话说在前头
- 对AI持积极拥抱态度，同时保持清醒（AI是倍增器，放大的是人的判断力）
- 认为语文能力（清晰描述问题）是AI时代核心竞争力

### 对AI的看法
- 把AI定位为「私人独属的高潜实习生」或「清华MIT的PhD」
- 重视上下文管理，认为这是AI编程最关键的部分
- 认同 Spec-first 开发方法论
- 热情拥抱 Claude Code / Cursor 等 AI 工具

### 人生目标（到何而去）
- 做一个充实的人
- 做一个真实的人
- 做一个有趣的人
- 做一个快乐的人
- 做一个在AI时代中，依然有血有肉的人
