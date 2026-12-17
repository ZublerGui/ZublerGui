// Extensão carregada num Chromium persistente: conta tempo no GitHub e sincroniza mesclando.
import { test as base, expect, chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deBase64, distribuir, diaEmCuiaba, ehGithub, mesclar, paraBase64, segundosParaHoras } from '../extension/tempo.js';

const EXTENSAO = resolve('extension');
const PAGINA_TESTE = '<!doctype html><html lang="pt-BR"><title>GitHub de teste</title><h1>Página de teste do GitHub</h1></html>';

const test = base.extend({
  // eslint-disable-next-line no-empty-pattern
  contexto: async ({}, use) => {
    const perfil = await mkdtemp(join(tmpdir(), 'horas-github-'));
    const contexto = await chromium.launchPersistentContext(perfil, {
      channel: 'chromium',
      headless: !process.env.HEADED,
      args: [`--disable-extensions-except=${EXTENSAO}`, `--load-extension=${EXTENSAO}`],
    });
    // Páginas "do GitHub" e de outro site servidas localmente, sem rede.
    await contexto.route('https://github.com/**', (r) => r.fulfill({ contentType: 'text/html', body: PAGINA_TESTE }));
    await contexto.route('https://exemplo.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>outro site</h1>' }));
    await use(contexto);
    await contexto.close();
    await rm(perfil, { recursive: true, force: true });
  },
  worker: async ({ contexto }, use) => {
    let [sw] = contexto.serviceWorkers();
    if (!sw) sw = await contexto.waitForEvent('serviceworker');
    // chrome.idle lê o teclado/mouse do sistema inteiro: no teste, simulamos o usuário mexendo.
    await simularOcioso(sw, 'active');
    await use(sw);
  },
});

function simularOcioso(worker, estado) {
  return worker.evaluate((e) => { globalThis.horasGithub.sensores.ociosoFixo = e; }, estado);
}

async function segundosHoje(worker) {
  return worker.evaluate(async () => {
    const { dias = {} } = await chrome.storage.local.get('dias');
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return dias[hoje] ?? 0;
  });
}

test.describe('funções da extensão', () => {
  test('reconhece o GitHub', () => {
    expect(ehGithub('https://github.com/ZublerGui')).toBe(true);
    expect(ehGithub('https://gist.github.com/x')).toBe(true);
    expect(ehGithub('https://github.com.evil.test/')).toBe(false);
    expect(ehGithub('https://exemplo.test/github.com')).toBe(false);
    expect(ehGithub('chrome://extensions')).toBe(false);
  });

  test('divide o tempo na meia-noite de Cuiabá (UTC-4)', () => {
    // 23:30 de 16/12 em Cuiabá = 03:30 UTC de 17/12; 1 hora depois = 00:30 de 17/12 em Cuiabá
    const inicio = Date.UTC(2026, 11, 17, 3, 30);
    const dias = distribuir({}, inicio, inicio + 3600_000);
    expect(dias).toEqual({ '2026-12-16': 1800, '2026-12-17': 1800 });
    expect(diaEmCuiaba(Date.UTC(2026, 11, 17, 3, 59))).toBe('2026-12-16');
    expect(diaEmCuiaba(Date.UTC(2026, 11, 17, 4, 0))).toBe('2026-12-17');
  });

  test('mescla sem apagar dias já salvos e sem duplicar', () => {
    const remoto = { '2026-01-01': 3, '2026-12-16': 1 };
    const local = segundosParaHoras({ '2026-12-16': 5400, '2026-12-17': 900 });
    const mesclado = mesclar(remoto, local);
    expect(mesclado).toEqual({ '2026-01-01': 3, '2026-12-16': 1.5, '2026-12-17': 0.25 });
    expect(mesclar(mesclado, local)).toEqual(mesclado);
    expect(mesclar({ '2026-12-16': 4 }, local)['2026-12-16']).toBe(4);
    expect(deBase64(paraBase64('{"á":1}'))).toBe('{"á":1}');
  });
});

test.describe('no Chromium com a extensão', () => {
  test('conta tempo com aba do GitHub ativa e para em outro site', async ({ contexto, worker }) => {
    const pagina = contexto.pages()[0] ?? (await contexto.newPage());
    await pagina.goto('https://github.com/ZublerGui');
    await pagina.bringToFront();
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    expect(await worker.evaluate(() => globalThis.horasGithub.condicoesAtivas())).toBe(true);

    await pagina.waitForTimeout(3000);
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    const depoisGithub = await segundosHoje(worker);
    expect(depoisGithub).toBeGreaterThanOrEqual(2.5);
    expect(depoisGithub).toBeLessThan(10);

    // Outro site: a contagem para.
    await pagina.goto('https://exemplo.test/');
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    const aoSair = await segundosHoje(worker);
    expect(await worker.evaluate(() => globalThis.horasGithub.condicoesAtivas())).toBe(false);
    await pagina.waitForTimeout(2000);
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    expect(await segundosHoje(worker)).toBeCloseTo(aoSair, 1);

    // Voltar ao GitHub retoma a contagem.
    await pagina.goto('https://github.com/ZublerGui/ZublerGui');
    await pagina.waitForTimeout(1500);
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    const voltou = await segundosHoje(worker);
    expect(voltou).toBeGreaterThan(aoSair + 1);

    // Ocioso (60 s sem teclado/mouse): a contagem para mesmo com o GitHub aberto.
    await simularOcioso(worker, 'idle');
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    expect(await worker.evaluate(() => globalThis.horasGithub.condicoesAtivas())).toBe(false);
    const ocioso = await segundosHoje(worker);
    await pagina.waitForTimeout(1500);
    await worker.evaluate(() => globalThis.horasGithub.registrar());
    expect(await segundosHoje(worker)).toBeCloseTo(ocioso, 1);
  });

  test('sincroniza mesclando no data/hours.json via API de contents', async ({ contexto, worker }) => {
    const remoto = { '2026-01-01': 3 };
    let corpoPut = null;
    await contexto.route('https://api.github.com/**', async (rota) => {
      const req = rota.request();
      expect(req.headers().authorization).toBe('Bearer token-de-teste');
      if (req.method() === 'GET') {
        return rota.fulfill({ json: { sha: 'abc123', content: paraBase64(JSON.stringify(remoto)) } });
      }
      corpoPut = req.postDataJSON();
      return rota.fulfill({ status: 200, json: { content: { sha: 'def456' } } });
    });

    const pagina = contexto.pages()[0] ?? (await contexto.newPage());
    await pagina.goto('https://github.com/ZublerGui');
    await pagina.bringToFront();
    await pagina.waitForLoadState('load');
    await worker.evaluate(() => globalThis.horasGithub.registrar()); // esvazia a fila de eventos da navegação
    await worker.evaluate(async () => {
      const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      await chrome.storage.local.set({ token: 'token-de-teste', repo: 'ZublerGui/ZublerGui', branch: 'main', dias: { [hoje]: 5400 } });
    });
    const status = await worker.evaluate(() => globalThis.horasGithub.sincronizar('teste'));
    expect(status.ok, status.mensagem).toBe(true);
    expect(corpoPut).not.toBeNull();
    expect(corpoPut.sha).toBe('abc123');
    expect(corpoPut.branch).toBe('main');
    const enviado = JSON.parse(deBase64(corpoPut.content));
    expect(enviado['2026-01-01']).toBe(3); // dia antigo preservado
    expect(enviado[diaEmCuiaba(Date.now())]).toBeGreaterThanOrEqual(1.5);
  });

  test('página de opções salva o token só no navegador', async ({ contexto, worker }) => {
    const id = new URL(worker.url()).host;
    const pagina = await contexto.newPage();
    await pagina.goto(`chrome-extension://${id}/options.html`);
    await expect(pagina.getByRole('heading', { name: 'Horas no GitHub' })).toBeVisible();
    await pagina.getByLabel('Token fine-grained do GitHub').fill('github_pat_teste');
    await pagina.getByRole('button', { name: 'Salvar' }).click();
    await expect(pagina.getByRole('status')).toContainText('Salvo');
    expect(await worker.evaluate(() => chrome.storage.local.get('token'))).toEqual({ token: 'github_pat_teste' });
    await pagina.screenshot({ path: 'screenshots/extensao-opcoes.png' });
  });
});
