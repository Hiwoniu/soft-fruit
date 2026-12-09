import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  retries: 0,
  workers: 2,
  use: { baseURL: (process.env.BASE_URL || 'http://localhost:8080').replace(/\/?$/, '/') },
  webServer: process.env.BASE_URL ? undefined : { command: 'node scripts/serve.mjs 8080', url: 'http://localhost:8080/index.html', reuseExistingServer: true },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: { args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] } } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
