// Extensão carregada num Chromium persistente: conta o tempo com o GitHub aberto e sincroniza mesclando.
import { expect } from '@playwright/test';
import {
  adicionarTrecho, calcularDias, deBase64, distribuir, diaEmCuiaba, ehGithub, juntarTrechos, mesclar, paraBase64,
  segundosParaHoras,
} from '../extension/tempo.js';
import { registrar, segundosHoje, sensores, test } from './apoio/extensao.js';

const ESPERA = 3000;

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
    expect(distribuir({}, inicio, inicio + 3600_000)).toEqual({ '2026-12-16': 1800, '2026-12-17': 1800 });
    const trechos = adicionarTrecho({}, inicio, inicio + 3600_000);
    expect(Object.keys(trechos)).toEqual(['2026-12-16', '2026-12-17']);
    expect(calcularDias({}, trechos)).toEqual({ '2026-12-16': 1800, '2026-12-17': 1800 });
    expect(diaEmCuiaba(Date.UTC(2026, 11, 17, 3, 59))).toBe('2026-12-16');
    expect(diaEmCuiaba(Date.UTC(2026, 11, 17, 4, 0))).toBe('2026-12-17');
  });

  test('trechos sobrepostos contam uma vez só (união)', () => {
    expect(juntarTrechos([[50, 80], [0, 10], [10, 20], [5, 15], [90, 90]])).toEqual([[0, 20], [50, 80]]);
    const t = Date.UTC(2026, 11, 17, 15, 0); // 11:00 em Cuiabá
    let trechos = adicionarTrecho({}, t, t + 60_000); // site
    trechos = adicionarTrecho(trechos, t + 30_000, t + 90_000); // Desktop, metade junto com o site
    trechos = adicionarTrecho(trechos, t, t + 60_000); // o mesmo trecho de novo
    expect(calcularDias({ '2026-12-17': 100 }, trechos)).toEqual({ '2026-12-17': 190 });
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
  test('conta com a aba do GitHub em segundo plano e a janela sem foco', async ({ contexto, worker }) => {
    const github = await contexto.newPage();
    await github.goto('https://github.com/ZublerGui');
    // Outra aba ativa na mesma janela e outra janela em foco: o GitHub fica escondido.
    const ids = await worker.evaluate(async () => {
      const [aba] = await chrome.tabs.query({ url: 'https://github.com/*' });
      await chrome.tabs.create({ windowId: aba.windowId, url: 'https://exemplo.test/', active: true });
      const outra = await chrome.windows.create({ url: 'https://exemplo.test/outra', focused: true });
      await chrome.windows.update(aba.windowId, { state: 'minimized' });
      await chrome.windows.update(outra.id, { focused: true });
      return { aba: aba.id, janela: aba.windowId, outra: outra.id };
    });
    await registrar(worker);
    await expect.poll(() => worker.evaluate(async ({ aba, janela }) => ({
      ativa: (await chrome.tabs.get(aba)).active,
      focada: (await chrome.windows.get(janela)).focused,
      ultimaFocada: (await chrome.windows.getLastFocused()).id === janela,
    }), ids)).toEqual({ ativa: false, focada: false, ultimaFocada: false });

    const antes = await segundosHoje(worker);
    await github.waitForTimeout(ESPERA);
    const r = await registrar(worker);
    expect(r).toMatchObject({ ativo: true, motivo: 'site', abas: 1 });
    const contado = (await segundosHoje(worker)) - antes;
    expect(contado).toBeGreaterThanOrEqual(2.5);
    expect(contado).toBeLessThan(6);
  });

  test('duas abas do GitHub não dobram o tempo e fechar a última para a contagem', async ({ contexto, worker }) => {
    const aba1 = await contexto.newPage();
    await aba1.goto('https://github.com/ZublerGui');
    const aba2 = await contexto.newPage();
    await aba2.goto('https://github.com/ZublerGui/ZublerGui');
    expect((await registrar(worker)).abas).toBe(2);

    const antes = await segundosHoje(worker);
    await aba1.waitForTimeout(ESPERA);
    await registrar(worker);
    const duasAbas = (await segundosHoje(worker)) - antes;
    expect(duasAbas).toBeGreaterThanOrEqual(2.5);
    expect(duasAbas).toBeLessThan(5); // tempo de relógio, não 2 × 3 s

    // Fechar uma aba: a outra continua contando.
    await aba1.close();
    await expect.poll(async () => (await registrar(worker)).abas).toBe(1);
    expect((await registrar(worker)).ativo).toBe(true);

    // Fechar a última: para (o evento de aba fechada já registra sozinho).
    await aba2.close();
    await expect.poll(() => worker.evaluate(async () => (await chrome.storage.local.get('ativoDesde')).ativoDesde)).toBeNull();
    const parado = await segundosHoje(worker);
    await worker.evaluate(() => new Promise((ok) => setTimeout(ok, 2000)));
    const r = await registrar(worker);
    expect(r).toMatchObject({ ativo: false, motivo: 'fechado', abas: 0 });
    expect(await segundosHoje(worker)).toBeCloseTo(parado, 1);
  });

  test('não conta com o computador bloqueado; parado sem mexer no mouse continua contando', async ({ contexto, worker }) => {
    const pagina = await contexto.newPage();
    await pagina.goto('https://github.com/ZublerGui');
    await registrar(worker);

    // Bloqueou (chrome.idle "locked"): fecha o trecho e pausa.
    await sensores(worker, { estadoFixo: 'locked' });
    expect(await registrar(worker, { estado: 'locked' })).toMatchObject({ ativo: false, motivo: 'bloqueado' });
    const bloqueado = await segundosHoje(worker);
    await pagina.waitForTimeout(2000);
    await registrar(worker);
    expect(await segundosHoje(worker)).toBeCloseTo(bloqueado, 1);

    // Desbloqueou mas ficou parado ("idle"): conta.
    await sensores(worker, { estadoFixo: 'idle' });
    expect((await registrar(worker)).ativo).toBe(true);
    await pagina.waitForTimeout(2000);
    await registrar(worker);
    expect(await segundosHoje(worker)).toBeGreaterThan(bloqueado + 1.5);
  });

  test('divide na virada do dia, não conta o tempo dormindo e não duplica', async ({ worker }) => {
    // 00:00 em Cuiabá (UTC-4) de 5 dias atrás: longe do tempo real que os outros eventos registram hoje.
    const dia = diaEmCuiaba(Date.now() - 5 * 86400_000);
    const meiaNoite = Date.parse(`${dia}T04:00:00Z`);
    const ontem = diaEmCuiaba(meiaNoite - 1);
    const dias = async () => {
      const d = await worker.evaluate(async () => (await chrome.storage.local.get('dias')).dias);
      return { ontem: d[ontem], dia: d[dia] };
    };

    // Relógio fixo e "GitHub aberto" (Desktop simulado); esvazia a fila antes de montar o cenário,
    // para nenhum evento com o relógio real atravessar o teste.
    await sensores(worker, { agoraFixo: meiaNoite + 45_000, desktopFalso: { ok: true, rodando: true, trechos: [] } });
    await registrar(worker, { desktop: true });
    await worker.evaluate((t) => chrome.storage.local.set({ ativoDesde: t - 30_000 }), meiaNoite);
    await registrar(worker);
    expect(await dias()).toEqual({ ontem: 30, dia: 45 });

    // Registrar de novo no mesmo instante não soma nada.
    await registrar(worker);
    expect(await dias()).toEqual({ ontem: 30, dia: 45 });

    // O PC dormiu 2 horas (sem alarmes): ao acordar, o buraco não conta.
    await sensores(worker, { agoraFixo: meiaNoite + 45_000 + 2 * 3600_000 });
    await registrar(worker);
    expect(await dias()).toEqual({ ontem: 30, dia: 45 });

    // Depois de acordar, o minuto seguinte (alarme) conta normalmente.
    await sensores(worker, { agoraFixo: meiaNoite + 45_000 + 2 * 3600_000 + 60_000 });
    await registrar(worker);
    expect(await dias()).toEqual({ ontem: 30, dia: 105 });
  });

  test('GitHub Desktop aberto conta; junto com o site conta uma vez só', async ({ contexto, worker }) => {
    for (const p of contexto.pages()) await p.goto('about:blank');
    await sensores(worker, { desktopFalso: { ok: true, rodando: true, trechos: [] } });
    expect(await registrar(worker, { desktop: true })).toMatchObject({ ativo: true, motivo: 'Desktop', abas: 0 });
    let antes = await segundosHoje(worker);
    await worker.evaluate(() => new Promise((ok) => setTimeout(ok, 2000)));
    await registrar(worker, { desktop: true });
    expect((await segundosHoje(worker)) - antes).toBeGreaterThanOrEqual(1.5);

    // Site e Desktop ao mesmo tempo: o relógio corre uma vez só.
    const pagina = await contexto.newPage();
    await pagina.goto('https://github.com/ZublerGui');
    expect(await registrar(worker, { desktop: true })).toMatchObject({ ativo: true, motivo: 'site e Desktop' });
    antes = await segundosHoje(worker);
    await pagina.waitForTimeout(ESPERA);
    await registrar(worker, { desktop: true });
    const juntos = (await segundosHoje(worker)) - antes;
    expect(juntos).toBeGreaterThanOrEqual(2.5);
    expect(juntos).toBeLessThan(5);

    // O gravador manda trechos que a extensão já contou ao vivo: nada muda (união, sem dobrar).
    const { trechos } = await worker.evaluate(() => chrome.storage.local.get('trechos'));
    const hoje = trechos[diaEmCuiaba(Date.now())];
    const total = await segundosHoje(worker);
    await sensores(worker, { desktopFalso: { ok: true, rodando: false, trechos: [[hoje[0][0], hoje.at(-1)[1]]] } });
    await registrar(worker, { desktop: true });
    expect(await segundosHoje(worker)).toBeCloseTo(total, 0);

    // Trecho do Desktop gravado com o Chrome fechado (3 dias atrás): entra no dia certo, uma vez só.
    const t = Date.now() - 3 * 86400_000;
    await sensores(worker, { desktopFalso: { ok: true, rodando: false, trechos: [[t, t + 60_000]] } });
    await registrar(worker, { desktop: true });
    await registrar(worker, { desktop: true });
    const dias = await worker.evaluate(async () => (await chrome.storage.local.get('dias')).dias);
    expect(dias[diaEmCuiaba(t)]).toBe(60);
  });

  test('sem o host do Desktop instalado, segue contando o site', async ({ contexto, worker }) => {
    await sensores(worker, { desktopFalso: null }); // chama o Native Messaging de verdade (não instalado aqui)
    const pagina = await contexto.newPage();
    await pagina.goto('https://github.com/ZublerGui');
    const r = await registrar(worker, { desktop: true });
    expect(r).toMatchObject({ ativo: true, motivo: 'site', desktop: { instalado: false, rodando: false } });
  });

  test('alarme de 1 minuto mantém a contagem mesmo com o service worker dormindo', async ({ worker }) => {
    const tick = await worker.evaluate(() => chrome.alarms.get('tick'));
    expect(tick.periodInMinutes).toBe(1);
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
    await pagina.waitForLoadState('load');
    await registrar(worker); // esvazia a fila de eventos da navegação
    await worker.evaluate(async () => {
      const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      await chrome.storage.local.set({ token: 'token-de-teste', repo: 'ZublerGui/ZublerGui', branch: 'main', base: { [hoje]: 5400 } });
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

  test('atualiza da versão 1.0 sem perder horas nem o token, e recarregar mantém tudo', async ({ contexto, worker }) => {
    const hoje = diaEmCuiaba(Date.now());
    await registrar(worker); // espera o registro do onInstalled terminar
    // Como a versão 1.0 deixava o armazenamento: só `dias` (segundos) e o token.
    await worker.evaluate(async (dia) => {
      await chrome.storage.local.clear();
      await chrome.storage.local.set({ token: 'github_pat_guardado', dias: { [dia]: 1548, '2026-12-17': 1548 } });
    }, hoje);
    await registrar(worker);
    const depois = await worker.evaluate(() => chrome.storage.local.get(['dias', 'base', 'token']));
    expect(depois.token).toBe('github_pat_guardado');
    expect(depois.base['2026-12-17']).toBe(1548);
    expect(depois.dias[hoje]).toBeGreaterThanOrEqual(1548);

    // O dono recarrega pelo botão de recarregar em chrome://extensions: fazemos igual.
    await worker.evaluate(() => chrome.storage.local.remove('estadoAtual'));
    const id = new URL(worker.url()).host;
    const pagina = await contexto.newPage();
    await pagina.goto('chrome://extensions');
    // Extensão sem compactação só funciona com o Modo do desenvolvedor ligado (como no Chrome do dono).
    const modoDev = pagina.locator('#devMode');
    if ((await modoDev.getAttribute('aria-checked')) !== 'true') await modoDev.click();
    await expect(modoDev).toHaveAttribute('aria-checked', 'true');
    await pagina.locator(`extensions-item#${id} #dev-reload-button`).click();
    // Depois de recarregar, o onInstalled roda de novo e grava o estado atual.
    const opcoes = await contexto.newPage();
    await expect.poll(async () => {
      try {
        await opcoes.goto(`chrome-extension://${id}/options.html`);
        return await opcoes.evaluate(async () => Boolean((await chrome.storage.local.get('estadoAtual')).estadoAtual));
      } catch {
        return false; // recarregando
      }
    }, { timeout: 15_000 }).toBe(true);
    const recarregado = await opcoes.evaluate(async () => ({
      ...(await chrome.storage.local.get(['token', 'dias'])),
      tick: await chrome.alarms.get('tick'),
    }));
    expect(recarregado.token).toBe('github_pat_guardado');
    expect(recarregado.dias['2026-12-17']).toBe(1548);
    expect(recarregado.tick.periodInMinutes).toBe(1);
  });

  test('página de opções salva o token só no navegador e explica como instalar o Desktop', async ({ contexto, worker }) => {
    await sensores(worker, { desktopFalso: null });
    const id = new URL(worker.url()).host;
    const pagina = await contexto.newPage();
    await pagina.goto(`chrome-extension://${id}/options.html`);
    await expect(pagina.getByRole('heading', { name: 'Horas no GitHub' })).toBeVisible();
    await expect(pagina.getByText('site, app do Chrome e GitHub Desktop')).toBeVisible();
    await expect(pagina.locator('#desktop')).toContainText('Não instalado');
    await expect(pagina.locator('#comando-desktop')).toHaveText(`powershell -ExecutionPolicy Bypass -File .\\desktop\\instalar.ps1 -IdExtensao ${id}`);
    await pagina.getByLabel('Token fine-grained do GitHub').fill('github_pat_teste');
    await pagina.getByRole('button', { name: 'Salvar' }).click();
    await expect(pagina.getByRole('status')).toContainText('Salvo');
    expect(await worker.evaluate(() => chrome.storage.local.get('token'))).toEqual({ token: 'github_pat_teste' });
    await pagina.screenshot({ path: 'screenshots/extensao-opcoes.png', fullPage: true });
  });

  test('popup diz por que está contando', async ({ contexto, worker }) => {
    await (await contexto.newPage()).goto('https://github.com/ZublerGui');
    const id = new URL(worker.url()).host;
    const popup = await contexto.newPage();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    await expect(popup.locator('#estado')).toHaveText('Contando agora: GitHub aberto no Chrome.');
    await popup.screenshot({ path: 'screenshots/extensao-popup.png' });
  });
});

test.describe('janela de app (PWA)', () => {
  test.use({ argsExtras: ['--app=data:text/html,<title>app</title>'] });

  test('aba do github.com na janela do app do Chrome conta igual', async ({ contexto, worker }) => {
    const app = contexto.pages()[0];
    await app.goto('https://github.com/ZublerGui');
    const r = await registrar(worker);
    const tipos = await worker.evaluate(async () => {
      const abas = await chrome.tabs.query({});
      return Promise.all(abas.filter((a) => a.url.startsWith('https://github.com/')).map(async (a) => (await chrome.windows.get(a.windowId)).type));
    });
    expect(tipos).toEqual(['app']);
    expect(r).toMatchObject({ ativo: true, motivo: 'site', abas: 1 });
    const antes = await segundosHoje(worker);
    await app.waitForTimeout(2000);
    await registrar(worker);
    expect((await segundosHoje(worker)) - antes).toBeGreaterThanOrEqual(1.5);
  });

  test('janela pop-up também conta', async ({ worker }) => {
    await worker.evaluate(() => chrome.windows.create({ type: 'popup', url: 'https://github.com/ZublerGui/ZublerGui' }));
    await expect.poll(async () => (await registrar(worker)).abas).toBeGreaterThanOrEqual(1);
  });
});
