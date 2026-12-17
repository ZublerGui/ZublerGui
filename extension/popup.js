import { diaEmCuiaba, formatarDuracao } from './tempo.js';

const { ativo, dias } = await chrome.runtime.sendMessage({ tipo: 'registrar' });
const { ultimoSync, token } = await chrome.storage.local.get(['ultimoSync', 'token']);
document.getElementById('hoje').textContent = formatarDuracao(dias[diaEmCuiaba(Date.now())] ?? 0);
document.getElementById('estado').textContent = ativo ? 'Contando agora.' : 'Pausado.';
document.getElementById('sync').textContent = !token
  ? 'Sem token: abra as opções.'
  : ultimoSync ? `Último envio: ${ultimoSync.mensagem}` : 'Ainda não sincronizou.';
document.getElementById('opcoes').addEventListener('click', () => chrome.runtime.openOptionsPage());
