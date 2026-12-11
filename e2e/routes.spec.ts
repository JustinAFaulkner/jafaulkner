import { expect, test } from '@playwright/test'

const routes: { path: string; heading: RegExp }[] = [
  { path: '/', heading: /^Engineering business-critical systems with operational precision$/ },
  { path: '/experience', heading: /^Production experience$/ },
  { path: '/stack', heading: /^Stack & Tooling$/ },
  { path: '/projects', heading: /^Independent projects$/ },
  { path: '/contact', heading: /^Let's build something$/ },
  { path: '/portal', heading: /^Client portal$/ },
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
  expect(robotsText).toContain('Allow: /api/mcp.php')
  expect(robotsText).toContain('Disallow: /api/')
  expect(robotsText).toContain('Agentmap: https://jafaulkner.com/.well-known/ard.json')
  expect(robotsText).not.toContain('<html')

  const llms = await request.get('/llms.txt')
  expect(llms.status()).toBe(200)
  const llmsText = await llms.text()
  expect(llmsText).toMatch(/^#\s+\S/m)
  expect(llmsText).toMatch(/\[[^\]]+\]\([^)]+\)/)
  expect(llmsText.length).toBeGreaterThanOrEqual(50)
  expect(llmsText).toContain('https://jafaulkner.com/api/mcp.php')
  expect(llmsText).not.toContain('<html')

  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.status()).toBe(200)
  const xml = await sitemap.text()
  expect(xml).toContain('https://jafaulkner.com/contact')
  expect(xml).not.toContain('<html')

  const ard = await request.get('/.well-known/ard.json')
  expect(ard.status()).toBe(200)
  const ardJson = await ard.json()
  expect(ardJson.entries).toHaveLength(1)
  expect(ardJson.entries[0].identifier).toBe('urn:air:jafaulkner.com:profile')
  expect(ardJson.entries[0].type).toBe('application/mcp-server-card+json')
  expect(ardJson.entries[0].url).toBe('https://jafaulkner.com/.well-known/mcp-server-card.json')

  const card = await request.get('/.well-known/mcp-server-card.json')
  expect(card.status()).toBe(200)
  const cardJson = await card.json()
  expect(cardJson.remotes[0].type).toBe('streamable-http')
  expect(cardJson.remotes[0].url).toBe('https://jafaulkner.com/api/mcp.php')
})

test('client portal link is on desktop and the sign-in form renders', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Client portal' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Client portal' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible()
})

test('client portal link is not in the mobile footer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Client portal' })).toBeHidden()
})

test('theme toggle switches to light', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
})
