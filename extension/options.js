import { formatarDuracao } from './tempo.js';

const $ = (id) => document.getElementById(id);

function mostrarStatus(s) {
  if (!s) return;
  const el = $('status');
  el.hidden = false;
  el.className = `status ${s.ok ? 'ok' : 'erro'}`;
  const quando = s.quando ? new Date(s.quando).toLocaleString('pt-BR') : '';
  el.textContent = `${s.mensagem}${quando ? ` (${quando})` : ''}`;
}

async function carregar() {
  const { token, repo, branch, dias = {}, ultimoSync } = await chrome.storage.local.get(['token', 'repo', 'branch', 'dias', 'ultimoSync']);
  $('token').value = token ?? '';
  $('repo').value = repo ?? 'ZublerGui/ZublerGui';
  $('branch').value = branch ?? 'main';
  const linhas = Object.entries(dias).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14);
  $('dias').innerHTML = '';
  for (const [dia, seg] of linhas) {
    const tr = document.createElement('tr');
    const [a, m, d] = dia.split('-');
    tr.innerHTML = `<td>${d}/${m}/${a}</td><td class="num">${formatarDuracao(seg)}</td>`;
    $('dias').append(tr);
  }
  if (!linhas.length) $('dias').innerHTML = '<tr><td colspan="2" class="suave">Nada contado ainda.</td></tr>';
  mostrarStatus(ultimoSync);
}

async function mostrarDesktop() {
  const { desktop } = await chrome.runtime.sendMessage({ tipo: 'registrar' });
  $('desktop').textContent = desktop?.instalado
    ? `Conectado: ${desktop.rodando ? 'GitHub Desktop aberto, contando.' : 'GitHub Desktop fechado.'}`
    : 'Não instalado: só o site e o app do Chrome estão sendo contados.';
  $('instalar-desktop').hidden = Boolean(desktop?.instalado);
  $('comando-desktop').textContent = `powershell -ExecutionPolicy Bypass -File .\\desktop\\instalar.ps1 -IdExtensao ${chrome.runtime.id}`;
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const repo = $('repo').value.trim() || 'ZublerGui/ZublerGui';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return mostrarStatus({ ok: false, mensagem: 'Repositório deve ser dono/nome.' });
  await chrome.storage.local.set({ token: $('token').value.trim(), repo, branch: $('branch').value.trim() || 'main' });
  mostrarStatus({ ok: true, mensagem: 'Salvo.', quando: Date.now() });
});

$('sincronizar').addEventListener('click', async () => {
  mostrarStatus({ ok: true, mensagem: 'Sincronizando…' });
  mostrarStatus(await chrome.runtime.sendMessage({ tipo: 'sincronizar' }));
  carregar();
mostrarDesktop();
});

$('apagar').addEventListener('click', async () => {
  await chrome.storage.local.remove('token');
  $('token').value = '';
  mostrarStatus({ ok: true, mensagem: 'Token apagado deste navegador.', quando: Date.now() });
});

carregar();
mostrarDesktop();
