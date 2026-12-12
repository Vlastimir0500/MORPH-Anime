import {defineConfig} from '@playwright/test'
// BASE_URL tests a published copy instead of the local build.
const base = process.env.BASE_URL ?? 'http://localhost:4173/MORPH-Anime/'
export default defineConfig({
  testDir: 'tests/browser', timeout: 120_000, workers: 1, retries: 0, reporter: process.env.CI ? [['list'], ['html', {open: 'never'}]] : 'list',
  use: {baseURL: base, channel: process.env.CHANNEL, viewport: {width: 1280, height: 720}, trace: 'retain-on-failure', launchOptions: {args: process.env.CHANNEL ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}},
  webServer: process.env.BASE_URL ? undefined : {command: 'npx vite preview --port 4173 --strictPort', url: base, reuseExistingServer: !process.env.CI},
})
