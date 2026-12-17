// Gráfico de barras por faixa: contagem de dias, cores sólidas, média por dia ativo.
import { test, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { FAIXAS, gerarGraficoSvg, montarAno } from '../scripts/quadro.mjs';
import { gerar } from '../scripts/gerar-quadro.mjs';

const HOJE = '2026-12-17';

test('conta os dias por faixa e calcula a média por dia ativo', () => {
  const dados = { '2026-12-01': 1, '2026-12-02': 2, '2026-12-03': 2.5, '2026-12-04': 9, '2026-12-05': 12, '2026-12-06': 0, '2025-01-01': 5 };
  const ano = montarAno(dados, HOJE);
  expect(ano.contagem).toEqual({ azul: 2, verde: 1, amarelo: 0, vermelho: 0, roxo: 2 }); // 2025-01-01 fica fora do último ano
  expect(ano.diasAtivos).toBe(5);
  expect(ano.media).toBeCloseTo(26.5 / 5);

  const svg = gerarGraficoSvg(dados, { hoje: HOJE });
  for (const f of FAIXAS) {
    expect(svg).toMatch(new RegExp(`fill="${f.cor}"[^>]*data-barra="${f.id}" data-dias="${ano.contagem[f.id]}"`));
    expect(svg).toContain(`>${f.rotulo}</text>`);
  }
  expect(svg).toContain('>5,3 h</text>');
  expect(svg).toContain('média por dia ativo · 5 dias');
});

test('sem dados: barras zeradas e média sem dados', () => {
  const svg = gerarGraficoSvg({}, { hoje: HOJE });
  expect(svg.match(/data-dias="0"/g)).toHaveLength(5);
  expect(svg).toContain('>– h</text>');
  expect(svg).toContain('as barras crescem conforme as horas forem contadas');
});

test('gráfico com dados de exemplo abre no navegador e tira screenshot', async ({ page }) => {
  await gerar({ dados: 'tests/fixtures/horas-exemplo.json', config: 'tests/fixtures/config-exemplo.json', saida: 'test-results/exemplo', hoje: HOJE });
  const exemplo = JSON.parse(await readFile('tests/fixtures/horas-exemplo.json', 'utf8'));
  const ano = montarAno(exemplo, HOJE);
  await mkdir('screenshots', { recursive: true });
  for (const tema of ['escuro', 'claro']) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(pathToFileURL(resolve(`test-results/exemplo/grafico-faixas-${tema}.svg`)).href);
    for (const f of FAIXAS) {
      await expect(page.locator(`[data-valor="${f.id}"]`)).toHaveText(String(ano.contagem[f.id]));
    }
    // a barra mais alta é a da faixa com mais dias
    const alturas = await page.$$eval('[data-barra]', (els) => els.map((e) => [e.dataset.barra, e.getBBox().height]));
    const maior = Object.entries(ano.contagem).sort((a, b) => b[1] - a[1])[0][0];
    expect(alturas.sort((a, b) => b[1] - a[1])[0][0]).toBe(maior);
    await page.locator('svg').screenshot({ path: `screenshots/grafico-exemplo-${tema}.png` });
  }
});
