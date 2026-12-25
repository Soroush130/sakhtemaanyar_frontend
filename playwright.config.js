// Browser tests of the main flows. The API is faked, so no server or database is needed: npm run e2e
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:5199', channel: 'chrome', locale: 'fa-IR' },
  webServer: { command: 'npx vite --host 127.0.0.1 --port 5199 --strictPort', url: 'http://127.0.0.1:5199', reuseExistingServer: false },
})
