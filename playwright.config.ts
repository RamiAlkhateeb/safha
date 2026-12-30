import { defineConfig } from '@playwright/test'

// The smoke suite runs against a production build served by `vite preview` under the GitHub Pages base path
// (/safha/), so a hard-coded "/" or a broken asset path fails here and not after deploy.
const PORT = 4183

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/safha/`,
    viewport: { width: 390, height: 844 },
    locale: 'ar',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    // accounts are on, with a project that does not exist: e2e/account.spec.ts answers for it
    env: {
      GITHUB_PAGES: 'true',
      GITHUB_REPOSITORY: 'owner/safha',
      VITE_SUPABASE_URL: 'https://fake-project.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'a-made-up-publishable-key',
    },
    url: `http://localhost:${PORT}/safha/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
