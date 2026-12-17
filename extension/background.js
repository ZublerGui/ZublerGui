// Service worker: conta o tempo com uma aba do GitHub ativa, janela em foco e usuário não ocioso.
//
// Como o service worker do Manifest V3 pode ser desligado a qualquer momento, nada fica só em memória:
// guardamos em chrome.storage.local o instante em que a contagem começou (`ativoDesde`) e, a cada
// evento (troca de aba, foco, ociosidade, alarme de 1 minuto), somamos o trecho decorrido nos dias.
import {
  deBase64, distribuir, diaEmCuiaba, ehGithub, iguais, mesclar, msAteMeiaNoite, paraBase64, segundosParaHoras,
} from './tempo.js';

const OCIOSO_SEG = 60;
const MAX_TRECHO_MS = 3 * 60 * 1000; // se o worker ficou parado mais que isso, não conta o buraco
const ARQUIVO = 'data/hours.json';
const PADRAO = { repo: 'ZublerGui/ZublerGui', branch: 'main' };

chrome.idle.setDetectionInterval(OCIOSO_SEG);

// --- fila: um registro por vez, para eventos simultâneos não se atropelarem ---
let fila = Promise.resolve();
function emFila(fn) {
  const p = fila.then(fn, fn);
  fila = p.catch(() => {});
  return p;
}

// chrome.idle lê o teclado/mouse do sistema inteiro. Nos testes, `ociosoFixo` simula esse estado
// ('active' ou 'idle') e vale tanto para a consulta quanto para o evento.
const sensores = { ociosoFixo: null };

async function condicoesAtivas(estadoOcioso) {
  const ocioso = sensores.ociosoFixo ?? estadoOcioso ?? (await chrome.idle.queryState(OCIOSO_SEG));
  if (ocioso !== 'active') return false;
  const janela = await chrome.windows.getLastFocused().catch(() => null);
  if (!janela || !janela.focused) return false;
  const [aba] = await chrome.tabs.query({ active: true, windowId: janela.id });
  return Boolean(aba && ehGithub(aba.url ?? aba.pendingUrl ?? ''));
}

/** Fecha o trecho em andamento e decide se um novo começa agora. */
function registrar({ estadoOcioso } = {}) {
  return emFila(async () => {
    const agora = Date.now();
    const { ativoDesde = null, dias = {} } = await chrome.storage.local.get(['ativoDesde', 'dias']);
    let novosDias = dias;
    if (ativoDesde) {
      let fim = agora;
      // Ao virar ocioso, o último minuto já era ocioso: não conta.
      if ((sensores.ociosoFixo ?? estadoOcioso) === 'idle') fim = Math.max(ativoDesde, agora - OCIOSO_SEG * 1000);
      if (fim - ativoDesde > MAX_TRECHO_MS) fim = ativoDesde + MAX_TRECHO_MS;
      if (fim > ativoDesde) novosDias = distribuir(dias, ativoDesde, fim);
    }
    const ativo = await condicoesAtivas(estadoOcioso);
    await chrome.storage.local.set({ dias: novosDias, ativoDesde: ativo ? agora : null });
    await atualizarBadge(novosDias, ativo);
    return { ativo, dias: novosDias };
  });
}

async function atualizarBadge(dias, ativo) {
  const seg = dias[diaEmCuiaba(Date.now())] ?? 0;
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
  if (alarme.name === 'tick') await registrar();
  if (alarme.name === 'sync') await sincronizar('a cada hora');
  if (alarme.name === 'virada') {
    agendarVirada();
    await sincronizar('virada do dia');
  }
});

// --- eventos que mudam as condições ---
chrome.tabs.onActivated.addListener(() => registrar());
chrome.tabs.onUpdated.addListener((_id, info, aba) => {
  if (aba.active && (info.url || info.status === 'complete')) registrar();
});
chrome.tabs.onRemoved.addListener(() => registrar());
chrome.windows.onFocusChanged.addListener(() => registrar());
chrome.idle.onStateChanged.addListener((estado) => registrar({ estadoOcioso: estado }));

chrome.runtime.onInstalled.addListener(async () => {
  await garantirAlarmes();
  await registrar();
});
chrome.runtime.onStartup.addListener(async () => {
  await garantirAlarmes();
  await chrome.storage.local.set({ ativoDesde: null });
  await registrar();
  await sincronizar('navegador aberto');
});

// Mensagens da página de opções e do popup
chrome.runtime.onMessage.addListener((msg, _remetente, responder) => {
  if (msg?.tipo === 'registrar') registrar().then(responder);
  else if (msg?.tipo === 'sincronizar') sincronizar('manual').then(responder);
  else return false;
  return true;
});

// Para os testes e para depuração no console do service worker.
globalThis.horasGithub = { registrar, sincronizar, condicoesAtivas, sensores };
