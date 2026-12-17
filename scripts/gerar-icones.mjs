// Gera os ícones PNG da extensão (16, 48, 128) a partir de um SVG, com o Playwright.
// Uso: node scripts/gerar-icones.mjs
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const cores = ['#2f6fed', '#1f9d55', '#e5b000', '#e03131', '#9b4de0', '#2f6fed', '#1f9d55', '#e5b000', '#9b4de0'];
const quadrados = cores.map((c, i) => `<rect x="${14 + (i % 3) * 36}" y="${14 + Math.floor(i / 3) * 36}" width="28" height="28" rx="6" fill="${c}"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#0d1117"/>${quadrados}</svg>`;

await mkdir('extension/icons', { recursive: true });
const navegador = await chromium.launch();
for (const lado of [16, 48, 128]) {
  const pagina = await navegador.newPage({ viewport: { width: lado, height: lado } });
  await pagina.setContent(`<style>html,body{margin:0;background:transparent}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${lado}" height="${lado}">`);
  await pagina.screenshot({ path: `extension/icons/icone-${lado}.png`, omitBackground: true });
  await pagina.close();
}
await navegador.close();
console.log('Ícones gerados em extension/icons/.');
