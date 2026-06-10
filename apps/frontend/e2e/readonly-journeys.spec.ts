import { test, expect } from '@playwright/test'

// 全部为只读旅程：不发评论、不登录成功、不触碰任何写库操作

test('文章详情：从列表点击进入，标题与正文可见', async ({ page }) => {
  await page.goto('/articles')

  // 文章卡片是带 h3 标题的 /articles/:id 链接（排除导航里的 /articles）
  const firstCard = page.locator('a[href^="/articles/"]:has(h3)').first()
  await expect(firstCard).toBeVisible()
  await firstCard.click()

  await expect(page).toHaveURL(/\/articles\/[^/]+$/)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()

  const prose = page.locator('.prose').first()
  await expect(prose).toBeVisible()
  const proseText = (await prose.innerText()).trim()
  expect(proseText.length).toBeGreaterThan(0)
})

test('搜索 "AI"：出现至少 1 个结果卡片', async ({ page }) => {
  await page.goto('/search')

  await page.getByPlaceholder('Search for articles...').fill('AI')
  await page.locator('form').getByRole('button', { name: 'Search' }).click()

  await expect(page).toHaveURL(/\/search\?q=AI/)
  await expect(page.getByText(/Found \d+ articles? for "AI"/)).toBeVisible()
  const resultCards = page.locator('a[href^="/articles/"]:has(h3)')
  await expect(resultCards.first()).toBeVisible()
  expect(await resultCards.count()).toBeGreaterThanOrEqual(1)
})

test('搜索不存在的词：出现空结果提示', async ({ page }) => {
  await page.goto('/search')

  await page.getByPlaceholder('Search for articles...').fill('zzzzqqqq')
  await page.locator('form').getByRole('button', { name: 'Search' }).click()

  await expect(page.getByText('No results for "zzzzqqqq"')).toBeVisible()
  await expect(page.locator('a[href^="/articles/"]:has(h3)')).toHaveCount(0)
})

test('Thoughts：列表渲染条目，点击进入详情正文可见', async ({ page }) => {
  await page.goto('/thoughts')

  // 时间线条目是 /thoughts/:id 链接（排除导航里的 /thoughts）
  const firstEntry = page.locator('a[href^="/thoughts/"]').first()
  await expect(firstEntry).toBeVisible()
  await firstEntry.click()

  await expect(page).toHaveURL(/\/thoughts\/[^/]+$/)

  const prose = page.locator('.prose').first()
  await expect(prose).toBeVisible()
  const proseText = (await prose.innerText()).trim()
  expect(proseText.length).toBeGreaterThan(0)
})

test('未登录访问 /admin/dashboard 被重定向到登录页', async ({ page }) => {
  await page.goto('/admin/dashboard')

  await expect(page).toHaveURL(/\/admin\/login/)
  await expect(page.getByRole('heading', { name: 'Admin Login' })).toBeVisible()
})

// 后端 auth 接口有 15 分钟 10 次限流，整个 spec 只做这一次失败登录尝试
test('登录失败：错误凭据提交后停留在登录页并显示错误', async ({ page }) => {
  await page.goto('/admin/login')

  await page.getByLabel('Email').fill('wrong@example.com')
  await page.getByLabel('Password').fill('wrongpassword')
  await page.getByRole('button', { name: 'Sign In' }).click()

  // 错误提示容器（红色错误框）出现，且未跳转到 dashboard
  await expect(page.locator('form div.text-red-600')).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/login/)
})

test('Photography 空态：显示"还没有相册"', async ({ page }) => {
  await page.goto('/photography')

  await expect(page.getByText('还没有相册')).toBeVisible()
  await expect(page.getByText('旅途中的照片即将到来')).toBeVisible()
})
