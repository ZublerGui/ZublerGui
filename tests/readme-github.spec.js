// Screenshot do README renderizado no GitHub, tema escuro (a branch precisa estar publicada).
// Uso: BRANCH=<branch> npm run screenshots:readme
import { test, expect } from '@playwright/test';

const BRANCH = process.env.BRANCH;

test('README da branch renderizado no GitHub (tema escuro)', async ({ page }) => {
  test.skip(!BRANCH, 'defina BRANCH=<nome da branch>');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`https://github.com/ZublerGui/ZublerGui/blob/${BRANCH}/README.md`, { waitUntil: 'networkidle' });
  const artigo = page.locator('article.markdown-body').first();
  await expect(artigo).toBeVisible();
  // espera as imagens (SVGs) carregarem e as animações terminarem
  await expect.poll(() => artigo.locator('img').evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
  await page.waitForTimeout(3500);
  await artigo.screenshot({ path: 'screenshots/readme-github-escuro.png' });
  await page.screenshot({ path: 'screenshots/readme-github-escuro-topo.png' });
});
