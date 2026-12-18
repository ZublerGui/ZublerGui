// Service worker: conta o tempo com o GitHub aberto: qualquer aba do github.com (em qualquer janela,
// inclusive a janela do app/PWA, em segundo plano ou sem foco) ou o GitHub Desktop aberto.
// Só pausa com o computador bloqueado/dormindo ou com tudo fechado.
//
// Como o service worker do Manifest V3 pode ser desligado a qualquer momento, nada fica só em memória:
// em chrome.storage.local guardamos o instante em que o trecho atual começou (`ativoDesde`) e os
// trechos de cada dia (`trechos`, em ms). A cada evento (aba aberta/fechada, bloqueio, alarme de
// 1 minuto) o trecho em andamento é fechado e juntado aos do dia. O tempo do dia é a UNIÃO dos
// trechos: várias abas, ou site e Desktop ao mesmo tempo, contam uma vez só.
import {
  adicionarTrecho, calcularDias, deBase64, diaEmCuiaba, ehGithub, iguais, juntarTrechos, mesclar, msAteMeiaNoite,
  paraBase64, segundosParaHoras,
} from './tempo.js';

// Com o alarme de 1 minuto, um trecho normal dura no máximo ~1 min. Se passou mais que isso desde o
// último registro, o computador dormiu ou o Chrome ficou parado: esse buraco não conta.
const LIMITE_BURACO_MS = 3 * 60 * 1000;
const DIAS_DETALHADOS = 35; // trechos guardados por dia; antes disso fica só o total
const HOST_DESKTOP = 'com.zublergui.horas_github';
const ARQUIVO = 'data/hours.json';
const PADRAO = { repo: 'ZublerGui/ZublerGui', branch: 'main' };

// --- fila: um registro por vez, para eventos simultâneos não se atropelarem ---
let fila = Promise.resolve();
function emFila(fn) {
  const p = fila.then(fn, fn);
  fila = p.catch(() => {});
  return p;
}

// Nos testes: `estadoFixo` simula chrome.idle ('active', 'idle' ou 'locked'), `agoraFixo` o relógio e
// `desktopFalso` a resposta do host do GitHub Desktop ({ rodando, trechos }).
const sensores = { estadoFixo: null, agoraFixo: null, desktopFalso: null };
const agora = () => sensores.agoraFixo ?? Date.now();

/** Bloqueado ou dormindo? ('idle', sem mexer no mouse, continua contando.) */
async function bloqueado(estado) {
  const e = sensores.estadoFixo ?? estado ?? (await chrome.idle.queryState(15));
  return e === 'locked';
}

/** Quantas abas do github.com estão abertas, em todas as janelas (normais, pop-up e app/PWA). */
async function abasGithub() {
  const abas = await chrome.tabs.query({});
  return abas.filter((aba) => ehGithub(aba.url || aba.pendingUrl || '')).length;
}

/**
 * Pergunta ao host de Native Messaging (desktop/host.ps1) se o GitHub Desktop está aberto e pega os
 * trechos que o gravador anotou desde `desde` (inclusive com o Chrome fechado).
 */
async function consultarDesktop(desde) {
  try {
    const r = sensores.desktopFalso
      ?? (await chrome.runtime.sendNativeMessage(HOST_DESKTOP, { tipo: 'desktop', desde }));
    if (!r || r.ok === false) throw new Error(r?.erro || 'resposta vazia');
    return { instalado: true, rodando: Boolean(r.rodando), trechos: Array.isArray(r.trechos) ? r.trechos : [] };
  } catch (erro) {
    return { instalado: false, rodando: false, trechos: [], erro: String(erro?.message ?? erro) };
  }
}

/**
 * Fecha o trecho em andamento e decide se um novo começa agora.
 * `desktop: true` também consulta o GitHub Desktop (no alarme de 1 min e ao abrir o popup); nos outros
 * eventos vale a última resposta, para não abrir um processo a cada troca de aba.
 */
function registrar({ estado, desktop = false } = {}) {
  return emFila(async () => {
    const t = agora();
    const salvo = await chrome.storage.local.get(['ativoDesde', 'trechos', 'base', 'dias', 'desktopStatus', 'desktopLidoAte']);
    let trechos = salvo.trechos ?? {};
    // Migração da versão 1.0 (só somava segundos): o que já foi contado vira a base fixa do dia.
    const base = salvo.base ?? { ...(salvo.dias ?? {}) };
    let desktopStatus = salvo.desktopStatus ?? { instalado: false, rodando: false };
    let desktopLidoAte = salvo.desktopLidoAte ?? 0;

    const inicio = salvo.ativoDesde;
    if (inicio && t > inicio && t - inicio <= LIMITE_BURACO_MS) trechos = adicionarTrecho(trechos, inicio, t);

    const travado = await bloqueado(estado);
    const limite = diaEmCuiaba(t - DIAS_DETALHADOS * 86400000);
    if (desktop) {
      const d = await consultarDesktop(desktopLidoAte);
      for (const [a, b] of juntarTrechos(d.trechos)) {
        desktopLidoAte = Math.max(desktopLidoAte, b);
        if (diaEmCuiaba(b) < limite) continue; // dia antigo já fechado: não mexe
        trechos = adicionarTrecho(trechos, a, Math.min(b, t));
      }
      desktopStatus = { instalado: d.instalado, rodando: d.rodando, erro: d.erro ?? null, quando: t };
    }
    const site = travado ? 0 : await abasGithub();
    const ativo = !travado && (site > 0 || desktopStatus.rodando);

    // Dias antigos: guarda só o total.
    for (const dia of Object.keys(trechos)) {
      if (dia < limite) {
        base[dia] = calcularDias(base, { [dia]: trechos[dia] })[dia];
        delete trechos[dia];
      }
    }
    const dias = calcularDias(base, trechos);
    const motivo = !ativo ? (travado ? 'bloqueado' : 'fechado') : site > 0 && desktopStatus.rodando ? 'site e Desktop' : site > 0 ? 'site' : 'Desktop';
    await chrome.storage.local.set({
      dias, trechos, base, desktopStatus, desktopLidoAte, ativoDesde: ativo ? t : null, estadoAtual: { ativo, motivo, abas: site },
    });
    await atualizarBadge(dias, ativo);
    return { ativo, motivo, abas: site, dias, desktop: desktopStatus };
  });
}

async function atualizarBadge(dias, ativo) {
  const seg = dias[diaEmCuiaba(agora())] ?? 0;
  const min = Math.floor(seg / 60);
  const texto = min === 0 ? '' : min < 60 ? `${min}m` : `${Math.floor(min / 60)}h`;
  await chrome.action.setBadgeText({ text: texto });
  await chrome.action.setBadgeBackgroundColor({ color: ativo ? '#1f9d55' : '#59636e' });
}

// --- sincronização com o repositório (API de contents) ---
async function api(caminho, token, opcoes = {}) {
  return fetch(`https://api.github.com${caminho}`, {
    ...opcoes,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opcoes.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

async function sincronizar(motivo = 'manual') {
  await registrar();
  const cfg = await chrome.storage.local.get(['token', 'repo', 'branch', 'dias']);
  const token = (cfg.token ?? '').trim();
  const repo = cfg.repo || PADRAO.repo;
  const branch = cfg.branch || PADRAO.branch;
  if (!token) return salvarStatus({ ok: false, mensagem: 'Sem token: configure na página de opções.' });

  const local = segundosParaHoras(cfg.dias ?? {});
  const caminho = `/repos/${repo}/contents/${ARQUIVO}`;
  try {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const resp = await api(`${caminho}?ref=${encodeURIComponent(branch)}`, token, { cache: 'no-store' });
      let remoto = {};
      let sha;
      if (resp.status === 200) {
        const json = await resp.json();
        sha = json.sha;
        const texto = deBase64(json.content ?? '').trim();
        remoto = texto ? JSON.parse(texto) : {};
      } else if (resp.status !== 404) {
        throw new Error(`GitHub respondeu ${resp.status} ao ler ${ARQUIVO}`);
      }
      const mesclado = mesclar(remoto, local);
      if (iguais(mesclado, remoto) && sha) {
        return salvarStatus({ ok: true, mensagem: 'Nada novo para enviar.', motivo });
      }
      const corpo = {
        message: `dados: horas de uso até ${diaEmCuiaba(Date.now())}`,
        content: paraBase64(`${JSON.stringify(mesclado, null, 2)}\n`),
        branch,
        ...(sha ? { sha } : {}),
      };
      const put = await api(caminho, token, { method: 'PUT', body: JSON.stringify(corpo) });
      if (put.ok) return salvarStatus({ ok: true, mensagem: 'Horas enviadas.', motivo });
      if (put.status === 409 || put.status === 422) continue; // arquivo mudou no meio: lê de novo
      throw new Error(`GitHub respondeu ${put.status} ao gravar ${ARQUIVO}`);
    }
    throw new Error('Conflito ao gravar: tente de novo.');
  } catch (erro) {
    return salvarStatus({ ok: false, mensagem: erro.message, motivo });
  }
}

async function salvarStatus(status) {
  const ultimoSync = { ...status, quando: Date.now() };
  await chrome.storage.local.set({ ultimoSync });
  return ultimoSync;
}

// --- alarmes ---
async function garantirAlarmes() {
  if (!(await chrome.alarms.get('tick'))) chrome.alarms.create('tick', { periodInMinutes: 1 });
  if (!(await chrome.alarms.get('sync'))) chrome.alarms.create('sync', { delayInMinutes: 5, periodInMinutes: 60 });
  if (!(await chrome.alarms.get('virada'))) agendarVirada();
}

function agendarVirada() {
  // 2 minutos depois da meia-noite de Cuiabá: fecha o dia e sincroniza.
  chrome.alarms.create('virada', { when: Date.now() + msAteMeiaNoite(Date.now()) + 2 * 60 * 1000 });
}

chrome.alarms.onAlarm.addListener(async (alarme) => {
  if (alarme.name === 'tick') await registrar({ desktop: true });
  if (alarme.name === 'sync') await sincronizar('a cada hora');
  if (alarme.name === 'virada') {
    agendarVirada();
    await sincronizar('virada do dia');
  }
});

// --- eventos que mudam as condições ---
chrome.tabs.onCreated.addListener(() => registrar());
chrome.tabs.onUpdated.addListener((_id, info) => {
  if (info.url || info.status === 'complete') registrar();
});
chrome.tabs.onReplaced.addListener(() => registrar());
chrome.tabs.onRemoved.addListener(() => registrar());
chrome.windows.onRemoved.addListener(() => registrar());
chrome.idle.onStateChanged.addListener((estado) => registrar({ estado }));

chrome.runtime.onInstalled.addListener(async () => {
  await garantirAlarmes();
  await registrar({ desktop: true });
});
chrome.runtime.onStartup.addListener(async () => {
  await garantirAlarmes();
  await chrome.storage.local.set({ ativoDesde: null }); // o tempo com o Chrome fechado não conta pelas abas
  await registrar({ desktop: true });
  await sincronizar('navegador aberto');
});

// Mensagens da página de opções e do popup
chrome.runtime.onMessage.addListener((msg, _remetente, responder) => {
  if (msg?.tipo === 'registrar') registrar({ desktop: true }).then(responder);
  else if (msg?.tipo === 'sincronizar') sincronizar('manual').then(responder);
  else return false;
  return true;
});

// Para os testes e para depuração no console do service worker.
globalThis.horasGithub = { registrar, sincronizar, sensores, abasGithub };
