import { expect, test } from '@playwright/test'

const routes: { path: string; heading: RegExp }[] = [
  { path: '/', heading: /^Engineering business-critical systems with operational precision$/ },
  { path: '/experience', heading: /^Production experience$/ },
  { path: '/stack', heading: /^Stack & Tooling$/ },
  { path: '/projects', heading: /^Independent projects$/ },
  { path: '/contact', heading: /^Let's build something$/ },
]

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

for (const route of routes) {
  test(`${route.path} renders its heading`, async ({ page }) => {
    await page.goto(route.path)
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible()
  })
}

test('discovery files are not the app shell', async ({ request }) => {
  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  const robotsText = await robots.text()
  expect(robotsText).toContain('User-agent: *')
  expect(robotsText).not.toContain('<html')

  const llms = await request.get('/llms.txt')
  expect(llms.status()).toBe(200)
  const llmsText = await llms.text()
  expect(llmsText).toMatch(/^#\s+\S/m)
  expect(llmsText).toMatch(/\[[^\]]+\]\([^)]+\)/)
  expect(llmsText.length).toBeGreaterThanOrEqual(50)
  expect(llmsText).not.toContain('<html')

  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  const xml = await sitemap.text()
  expect(xml).toContain('https://jafaulkner.com/contact')
  expect(xml).not.toContain('<html')
})

test('theme toggle switches to light', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
})
