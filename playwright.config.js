import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'es-CO',
    viewport: { width: 420, height: 860 }
  },
  webServer: {
    command: 'node tools/servidor-e2e.cjs 4173',
    port: 4173,
    reuseExistingServer: !process.env.CI
  },
  reporter: process.env.CI ? 'line' : 'list'
})
