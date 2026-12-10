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

test('theme toggle switches to light', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
})
