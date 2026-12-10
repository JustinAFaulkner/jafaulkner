import { defineConfig, devices } from '@playwright/test'

const port = 4173
const preview = `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'line',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    ...devices['Desktop Chrome'],
  },
  webServer: {
    // CI builds in the workflow, then this command only serves dist.
    command: process.env.CI ? preview : `npm run build && ${preview}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
