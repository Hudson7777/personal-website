# Site Restructure Design

**Date:** 2026-04-08  
**Scope:** 导航重构、About Me 页、Thoughts 页、Articles 分类扩展、首页改版

---

## 1. 导航结构

最终导航（6个 tab，顺序如下）：

```
Home | About Me | Articles | Thoughts | Travel | Photography
```

- **Home** — 现有，改版首页内容
- **About Me** — 新增，路由 `/about`
- **Articles** — 现有，子分类扩展
- **Thoughts** — 新增，路由 `/thoughts`
- **Travel** — 现有，保持不变
- **Photography** — 现有，保持不变

---

## 2. Articles 分类变更

### 分类枚举

**旧：** `'ai' | 'travel' | 'photography' | 'history'`  
**新：** `'ai' | 'history' | 'investment'`

- 删除 `travel`、`photography`（它们已有独立页面，不再是 Article 分类）
- 新增 `investment`（结构化财经/个股分析）

### 影响范围

- 后端 `apps/backend/src/schemas/articleSchema.ts` — `ArticleCategory` 枚举
- 前端 `apps/frontend/src/data/mockArticles.ts` — `ArticleCategory` 类型
- 前端 `apps/frontend/src/pages/Articles.tsx` — 分类 tab 标签
- 管理后台 `apps/frontend/src/pages/AdminArticleEditor.tsx` — 分类选择器

### Articles 页面 tab 标签

```
All | AI | History | Investment
```

---

## 3. About Me 页面（新增）

### 路由
`/about`

### 内容结构（来自学城 About Me 文档）

四个章节，每章有题头引言（古诗词）：

1. **从何而来** — 引言：此心安处是吾乡。00年生人，安徽→香港→波士顿→北京，ISTP-A，从P向J发展。
2. **工作中的我** — 引言：烟雨任平生。计算机视觉→人机交互→前端→数据，全栈，热爱AI，工作原则。
3. **生活里的我** — 引言：诗酒趁年华。人文社科爱好者，书/电影/游戏/体育/摄影/股市，solo trip，博物馆重度患者。
4. **到何而去** — 引言：千里快哉风。做充实、真实、有趣、快乐、有血有肉的人。

### 页面设计

- 页面顶部：大标题 "About Me" + 副标题
- 每个章节：`<section>` 块，章节标题 + 引言（斜体引用样式）+ 正文
- 整体风格：安静、克制，与现有 card-base 风格一致
- 不显示图片（学城图片链接为内网地址，无法访问）

### 首页 About Me 模块

- 位置：Hero 下方，"Latest Articles" 上方（原在底部，移至顶部）
- 内容：精简为 2-3 句话，基于学城文档重写，替换当前的占位文案
- 不加"了解更多"按钮（保持简洁）

---

## 4. Thoughts 页面（新增）

### 路由
`/thoughts`

### 数据模型

Thoughts 复用 `Article` 模型，`category = 'thoughts'`。

**分类枚举最终版：** `'ai' | 'history' | 'investment' | 'thoughts'`

> 注意：`thoughts` 不出现在 Articles 页的筛选 tab 中，只在 Thoughts 页使用。

### 标签体系（tags 字段）

Thoughts 通过 `tags` 字段做二级筛选，预设标签：

- `AI`、`职场`、`生活`、`投资`、`读书`、`随想`

### 页面布局：时间轴风格

```
[年份标题]
  ├── [左侧竖线] [日期] [标题]
  |                    [摘要文字]
  |                    [标签 chip]
  ├── [左侧竖线] [日期] [标题]
  ...
[更早的年份]
  ...
```

- 按时间倒序，先按年份分组
- 左侧细竖线 + 圆点节点
- 点击标题进入文章详情（复用 ArticleDetail 页面）
- 顶部标签筛选栏（All + 各标签）

### 初始内容来源（需录入数据库）

从以下学城文档提取，整理为独立 thought 条目：

**重点来源：**
- 杂谈杂想（2720163730）：知乎 vs 小红书、AI时代该怎么做、焦虑的反义词是具体、职场创新与安全的平衡、跳槽风险量化、我们那闪耀着的"热情"等
- 软性技能（2720381711）：待读取后整理

**次要来源：**
- AI杂想（2720821396）：工程师往上走、设计能力、把AI当应届生等观点
- 优秀文章（2721500669）：可作为 Thoughts 中"读书/阅读推荐"类条目

> 初始内容通过管理后台录入，不做数据库 seed 脚本（避免硬编码）。

---

## 5. 后端变更

### `articleSchema.ts`

```ts
// 旧
export const ArticleCategory = z.enum(['ai', 'travel', 'photography', 'history'])
// 新
export const ArticleCategory = z.enum(['ai', 'history', 'investment', 'thoughts'])
```

### 数据库

`Article.category` 字段为 `String` 类型（无 enum 约束），无需 migration，直接改 schema 校验即可。

已有数据中 `travel`/`photography` 分类的文章：目前数据库为空（项目刚搭建），无需数据迁移。

---

## 6. 前端新增文件

| 文件 | 说明 |
|------|------|
| `src/pages/About.tsx` | About Me 独立页面 |
| `src/pages/Thoughts.tsx` | Thoughts 时间轴页面 |

### 复用现有组件

- `ArticleDetail` — Thoughts 详情页直接复用，无需新建
- `CategoryPage` — Travel/Photography 继续使用
- `Section`、`Container`、`Badge` — About 页布局复用

---

## 7. 路由变更（App.tsx）

新增：
```tsx
<Route path="/about" element={<About />} />
<Route path="/thoughts" element={<Thoughts />} />
<Route path="/thoughts/:id" element={<ArticleDetail />} />
```

---

## 8. 不在本次 scope 内

- Travel、Photography 页面内容本身不改
- 管理后台新增 Thoughts 专属管理界面（复用现有 AdminArticles，category 筛选即可）
- SEO/sitemap 更新（后续）
- 初始内容录入（设计完成后手动通过后台录入）
