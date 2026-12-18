// @ts-check
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/readme-github.spec.js'],
  outputDir: 'test-results/artefatos',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'svgs', testMatch: /(quadro|grafico)\.spec\.js/ },
    { name: 'extensao', testMatch: /extensao\.spec\.js/ },
    { name: 'desktop', testMatch: /desktop\.spec\.js/ },
  ],
});
