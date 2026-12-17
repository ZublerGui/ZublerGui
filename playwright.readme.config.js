// @ts-check
// Screenshots do README renderizado no GitHub (precisa de internet e da branch publicada).
// Uso: BRANCH=<branch> npx playwright test --config playwright.readme.config.js
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: /readme-github\.spec\.js/,
  outputDir: 'test-results/artefatos-readme',
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  use: { browserName: 'chromium', colorScheme: 'dark', locale: 'pt-BR' },
});
