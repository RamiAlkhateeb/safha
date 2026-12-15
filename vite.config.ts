/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves a project site at https://<owner>.github.io/<repo>/, so production builds need that subpath.
// The repo name comes from Actions' GITHUB_REPOSITORY ("owner/repo"); 'safha' is the fallback for local
// `GITHUB_PAGES=true` builds. A repo named <owner>.github.io is served at the root. Local dev stays at '/'.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'safha'
const pagesBase = repo.toLowerCase().endsWith('.github.io') ? '/' : `/${repo}/`

export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? pagesBase : '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
})
