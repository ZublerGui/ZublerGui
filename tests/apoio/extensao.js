// Fixture: Chromium persistente com a extensão carregada e páginas "do GitHub" servidas localmente.
import { test as base, chromium } from '@playwright/test';
import { resolve, join } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';

export const EXTENSAO = resolve('extension');
const PAGINA_TESTE = '<!doctype html><html lang="pt-BR"><title>GitHub de teste</title><h1>Página de teste do GitHub</h1></html>';

export const test = base.extend({
  argsExtras: [[], { option: true }],
  envExtra: [{}, { option: true }],
  contexto: async ({ argsExtras, envExtra }, use) => {
    const perfil = await mkdtemp(join(tmpdir(), 'horas-github-'));
    const contexto = await chromium.launchPersistentContext(perfil, {
      channel: 'chromium',
      headless: !process.env.HEADED,
      args: [`--disable-extensions-except=${EXTENSAO}`, `--load-extension=${EXTENSAO}`, ...argsExtras],
      env: { ...process.env, ...envExtra },
    });
    await contexto.route('https://github.com/**', (r) => r.fulfill({ contentType: 'text/html', body: PAGINA_TESTE }));
    await contexto.route('https://exemplo.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>outro site</h1>' }));
    await use(contexto);
    await contexto.close();
    await rm(perfil, { recursive: true, force: true, maxRetries: 5 });
  },
  worker: async ({ contexto }, use) => {
    let [sw] = contexto.serviceWorkers();
    if (!sw) sw = await contexto.waitForEvent('serviceworker');
    // Por padrão: tela desbloqueada e GitHub Desktop fechado (cada teste muda o que precisar).
    await sw.evaluate(() => {
      Object.assign(globalThis.horasGithub.sensores, { estadoFixo: 'active', desktopFalso: { ok: true, rodando: false, trechos: [] } });
    });
    await use(sw);
  },
});

export const registrar = (worker, opcoes) => worker.evaluate((o) => globalThis.horasGithub.registrar(o), opcoes);

export function segundosHoje(worker) {
  return worker.evaluate(async () => {
    const { dias = {} } = await chrome.storage.local.get('dias');
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return dias[hoje] ?? 0;
  });
}

export function sensores(worker, valores) {
  return worker.evaluate((v) => Object.assign(globalThis.horasGithub.sensores, v), valores);
}
