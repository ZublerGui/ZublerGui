// Quadro anual: cores sólidas por faixa, grade 53x7, notas e screenshots.
import { test, expect } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { FAIXAS, TEMAS, corDe, faixaDe, gerarQuadroSvg, montarAno } from '../scripts/quadro.mjs';
import { gerar } from '../scripts/gerar-quadro.mjs';

const HOJE = '2026-12-17';
const AZUL = '#2f6fed';
const VERDE = '#1f9d55';
const AMARELO = '#e5b000';
const VERMELHO = '#e03131';
const ROXO = '#9b4de0';

const exemplo = JSON.parse(await readFile(resolve('tests/fixtures/horas-exemplo.json'), 'utf8'));

function corDoDia(svg, dia) {
  const m = svg.match(new RegExp(`<rect [^>]*fill="(#[0-9a-f]{6})"[^>]*data-dia="${dia}"`));
  return m?.[1];
}

test.describe('faixas de cor', () => {
  test('cores sólidas: mesma cor dentro da faixa, limites certos', () => {
    expect(corDe(1)).toBe(AZUL);
    expect(corDe(2)).toBe(AZUL); // 1 h e 2 h = mesmo azul
    expect(corDe(0.1)).toBe(AZUL);
    expect(corDe(2.5)).toBe(VERDE);
    expect(corDe(4)).toBe(VERDE);
    expect(corDe(4.01)).toBe(AMARELO);
    expect(corDe(6)).toBe(AMARELO);
    expect(corDe(7)).toBe(VERMELHO);
    expect(corDe(8)).toBe(VERMELHO);
    expect(corDe(9)).toBe(ROXO);
    expect(corDe(12)).toBe(ROXO);
    expect(corDe(15)).toBe(ROXO);
    expect(faixaDe(0)).toBeNull();
    expect(corDe(0, TEMAS.escuro)).toBe(TEMAS.escuro.vazio);
    expect(corDe(0, TEMAS.claro)).toBe(TEMAS.claro.vazio);
    expect(new Set(FAIXAS.map((f) => f.cor)).size).toBe(5);
  });

  test('SVG gerado da fixture pinta cada dia com a cor da faixa', () => {
    const dados = { '2026-12-01': 1, '2026-12-02': 2, '2026-12-03': 2.5, '2026-12-04': 9, '2026-12-07': 5, '2026-12-08': 7.5, '2026-12-09': 0 };
    for (const tema of ['escuro', 'claro']) {
      const svg = gerarQuadroSvg(dados, { hoje: HOJE, inicioContagem: '2026-12-01', tema });
      expect(corDoDia(svg, '2026-12-01')).toBe(AZUL);
      expect(corDoDia(svg, '2026-12-02')).toBe(AZUL);
      expect(corDoDia(svg, '2026-12-03')).toBe(VERDE);
      expect(corDoDia(svg, '2026-12-04')).toBe(ROXO);
      expect(corDoDia(svg, '2026-12-07')).toBe(AMARELO);
      expect(corDoDia(svg, '2026-12-08')).toBe(VERMELHO);
      expect(corDoDia(svg, '2026-12-09')).toBe(TEMAS[tema].vazio);
      expect(corDoDia(svg, '2026-12-10')).toBe(TEMAS[tema].vazio);
      // sem opacidade/intensidade variável nos quadrados
      expect(svg).not.toMatch(/data-dia="[^"]+"[^>]*fill-opacity/);
    }
  });

  test('grade de 53 semanas x 7 dias terminando hoje, com tooltip', () => {
    const ano = montarAno({}, HOJE);
    expect(ano.semanas).toHaveLength(53);
    expect(ano.semanas.slice(0, 52).every((s) => s.length === 7)).toBe(true);
    expect(ano.dias.at(-1).iso).toBe(HOJE);
    expect(ano.dias[0].diaSemana).toBe(0); // começa num domingo

    const svg = gerarQuadroSvg({ '2026-12-16': 2.5 }, { hoje: HOJE, inicioContagem: '2026-12-01' });
    expect(svg).toContain('<title>qua, 16 de dez. de 2026: 2 h 30 min</title>');
    expect(svg.match(/data-dia=/g)).toHaveLength(ano.dias.length);
  });

  test('arquivo vazio: quadro vazio com "contagem iniciada em"', () => {
    const svg = gerarQuadroSvg({}, { hoje: HOJE, inicioContagem: HOJE });
    expect(svg).toContain('contagem iniciada em 17/12/2026');
    expect(svg).toContain('ainda sem horas registradas');
    expect(svg).toContain('>0 h</tspan>');
    for (const f of FAIXAS) expect(svg).not.toMatch(new RegExp(`fill="${f.cor}"[^>]*data-dia=`));
  });

  test('total de horas no título', () => {
    const ano = montarAno(exemplo, HOJE);
    const svg = gerarQuadroSvg(exemplo, { hoje: HOJE, tema: 'escuro' });
    expect(ano.total).toBeGreaterThan(100);
    expect(svg).toContain(`${new Intl.NumberFormat('pt-BR').format(Math.round(ano.total))} h</tspan>`);
  });
});

test.describe('no navegador', () => {
  test.beforeAll(async () => {
    await gerar({ dados: 'tests/fixtures/horas-exemplo.json', config: 'tests/fixtures/config-exemplo.json', saida: 'test-results/exemplo', hoje: HOJE });
    await gerar({ dados: 'tests/fixtures/vazio.json', config: 'tests/fixtures/config-vazio.json', saida: 'test-results/vazio', hoje: HOJE });
  });

  for (const tema of ['escuro', 'claro']) {
    test(`quadro com dados de exemplo (${tema}) abre e tira screenshot`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: tema === 'escuro' ? 'dark' : 'light' });
      await page.goto(pathToFileURL(resolve(`test-results/exemplo/quadro-horas-${tema}.svg`)).href);
      const svg = page.locator('svg');
      await expect(svg).toBeVisible();
      // cores renderizadas de fato no navegador
      const cores = await page.$$eval('rect[data-faixa]', (rs) => {
        const porFaixa = {};
        for (const r of rs) (porFaixa[r.dataset.faixa] ??= new Set()).add(getComputedStyle(r).fill);
        return Object.fromEntries(Object.entries(porFaixa).map(([k, v]) => [k, [...v]]));
      });
      expect(cores.azul).toEqual(['rgb(47, 111, 237)']);
      expect(cores.verde).toEqual(['rgb(31, 157, 85)']);
      expect(cores.amarelo).toEqual(['rgb(229, 176, 0)']);
      expect(cores.vermelho).toEqual(['rgb(224, 49, 49)']);
      expect(cores.roxo).toEqual(['rgb(155, 77, 224)']);
      expect(cores.vazio).toHaveLength(1);
      await mkdir('screenshots', { recursive: true });
      await svg.screenshot({ path: `screenshots/quadro-exemplo-${tema}.png` });
    });
  }

  test('quadro vazio (estado inicial publicado) tira screenshot', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(pathToFileURL(resolve('test-results/vazio/quadro-horas-escuro.svg')).href);
    await expect(page.locator('[data-nota="cabecalho"]')).toContainText('contagem iniciada em 17/12/2026');
    await page.locator('svg').screenshot({ path: 'screenshots/quadro-vazio-escuro.png' });
  });

  test('assets publicados não usam dados inventados', async () => {
    const publicado = JSON.parse(await readFile('data/hours.json', 'utf8'));
    const svg = await readFile('assets/quadro-horas-escuro.svg', 'utf8');
    const diasComHoras = (svg.match(/data-faixa="(azul|verde|amarelo|vermelho|roxo)"/g) ?? []).length;
    const diasNoArquivo = Object.values(publicado).filter((h) => h > 0).length;
    expect(diasComHoras).toBeLessThanOrEqual(diasNoArquivo);
  });
});

