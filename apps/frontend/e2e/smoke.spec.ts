import { test, expect } from '@playwright/test'

test('首页正常加载', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/.+/)
  await expect(page.locator('body')).toBeVisible()
})

test('文章列表页可访问', async ({ page }) => {
  await page.goto('/articles')
  await expect(page.locator('body')).toBeVisible()
  // 不应出现白屏（无内容）
  const bodyText = await page.locator('body').innerText()
  expect(bodyText.length).toBeGreaterThan(10)
})

test('导航链接存在', async ({ page }) => {
  await page.goto('/')
  // 页面有可点击的导航元素
  const links = page.locator('a[href]')
  await expect(links.first()).toBeVisible()
})
