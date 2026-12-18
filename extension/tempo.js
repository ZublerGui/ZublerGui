// Funções puras da extensão (sem chrome.*), também usadas nos testes.

export const FUSO = 'America/Cuiaba';

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
});
const formatoHora = new Intl.DateTimeFormat('en-GB', {
  timeZone: FUSO, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

/** "AAAA-MM-DD" do instante `ms` no fuso de Cuiabá. */
export function diaEmCuiaba(ms) {
  return formatoDia.format(new Date(ms));
}

/** Milissegundos que faltam para a meia-noite de Cuiabá depois do instante `ms`. */
export function msAteMeiaNoite(ms) {
  const [h, m, s] = formatoHora.format(new Date(ms)).split(':').map(Number);
  const passados = ((h * 60 + m) * 60 + s) * 1000 + (ms % 1000);
  return 86400000 - passados;
}

/** Endereço conta como GitHub? (github.com e subdomínios, como gist.github.com) */
export function ehGithub(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return u.hostname === 'github.com' || u.hostname.endsWith('.github.com');
  } catch {
    return false;
  }
}

/**
 * Soma o intervalo [inicio, fim) em `dias` ({ "AAAA-MM-DD": segundos }),
 * dividindo na meia-noite de Cuiabá. Devolve um objeto novo.
 */
export function distribuir(dias, inicio, fim) {
  const saida = { ...dias };
  let t = inicio;
  while (t < fim) {
    const corte = Math.min(fim, t + msAteMeiaNoite(t));
    const dia = diaEmCuiaba(t);
    saida[dia] = Math.round(((saida[dia] ?? 0) + (corte - t) / 1000) * 1000) / 1000;
    t = corte;
  }
  return saida;
}

/** Ordena e junta trechos [inicio, fim] que se sobrepõem ou se encostam (a união deles). */
export function juntarTrechos(lista) {
  const ordenados = lista.filter(([a, b]) => b > a).map(([a, b]) => [a, b]).sort((x, y) => x[0] - y[0]);
  const saida = [];
  for (const [a, b] of ordenados) {
    const ultimo = saida[saida.length - 1];
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else saida.push([a, b]);
  }
  return saida;
}

/**
 * Acrescenta o trecho [inicio, fim) em `trechos` ({ "AAAA-MM-DD": [[ini, fim], ...] }),
 * cortando na meia-noite de Cuiabá e juntando com o que já existe: o mesmo tempo nunca conta duas vezes.
 */
export function adicionarTrecho(trechos, inicio, fim) {
  const saida = { ...trechos };
  let t = inicio;
  while (t < fim) {
    const corte = Math.min(fim, t + msAteMeiaNoite(t));
    const dia = diaEmCuiaba(t);
    saida[dia] = juntarTrechos([...(saida[dia] ?? []), [t, corte]]);
    t = corte;
  }
  return saida;
}

/** Segundos cobertos pela união dos trechos. */
export function segundosDosTrechos(lista) {
  return juntarTrechos(lista).reduce((soma, [a, b]) => soma + (b - a) / 1000, 0);
}

/** { dia: segundos } = segundos antigos (`base`) + união dos trechos do dia. */
export function calcularDias(base, trechos) {
  const saida = { ...base };
  for (const [dia, lista] of Object.entries(trechos)) {
    saida[dia] = Math.round(((saida[dia] ?? 0) + segundosDosTrechos(lista)) * 1000) / 1000;
  }
  return ordenar(saida);
}

/** { dia: segundos } -> { dia: horas com 2 casas } (descarta dias com 0). */
export function segundosParaHoras(dias) {
  const saida = {};
  for (const [dia, seg] of Object.entries(dias)) {
    const h = Math.round((seg / 3600) * 100) / 100;
    if (h > 0) saida[dia] = h;
  }
  return saida;
}

/**
 * Mescla as horas locais no JSON remoto sem apagar nada:
 * dia que só existe no remoto fica; dia nos dois fica com o maior valor
 * (sincronizar duas vezes não duplica horas).
 */
export function mesclar(remoto, local) {
  const saida = { ...remoto };
  for (const [dia, h] of Object.entries(local)) {
    const atual = Number(saida[dia]) || 0;
    if (h > atual) saida[dia] = h;
  }
  return ordenar(saida);
}

export function ordenar(obj) {
  return Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

export function iguais(a, b) {
  return JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
}

export function formatarDuracao(segundos) {
  const min = Math.floor(segundos / 60);
  const h = Math.floor(min / 60);
  if (h === 0) return `${min} min`;
  return `${h} h ${String(min % 60).padStart(2, '0')} min`;
}

// Base64 com UTF-8 (a API de contents do GitHub usa base64).
export function paraBase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function deBase64(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
