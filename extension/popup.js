import { diaEmCuiaba, formatarDuracao } from './tempo.js';

const { ativo, motivo, dias } = await chrome.runtime.sendMessage({ tipo: 'registrar' });
const { ultimoSync, token } = await chrome.storage.local.get(['ultimoSync', 'token']);
document.getElementById('hoje').textContent = formatarDuracao(dias[diaEmCuiaba(Date.now())] ?? 0);
const MOTIVOS = {
  site: 'Contando agora: GitHub aberto no Chrome.',
  Desktop: 'Contando agora: GitHub Desktop aberto.',
  'site e Desktop': 'Contando agora: site e GitHub Desktop (conta uma vez só).',
  bloqueado: 'Pausado: computador bloqueado.',
  fechado: 'Pausado: nenhum GitHub aberto.',
};
document.getElementById('estado').textContent = MOTIVOS[motivo] ?? (ativo ? 'Contando agora.' : 'Pausado.');
document.getElementById('sync').textContent = !token
  ? 'Sem token: abra as opções.'
  : ultimoSync ? `Último envio: ${ultimoSync.mensagem}` : 'Ainda não sincronizou.';
document.getElementById('opcoes').addEventListener('click', () => chrome.runtime.openOptionsPage());
