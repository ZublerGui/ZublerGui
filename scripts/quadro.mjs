// Gera o quadro anual de horas e o gráfico de faixas (SVG) a partir de { "AAAA-MM-DD": horas }.
// Sem dependências: só Node.

export const FUSO = 'America/Cuiaba';

// Cores sólidas por faixa. Sem variação de intensidade dentro da faixa.
export const FAIXAS = [
  { id: 'azul', cor: '#2f6fed', min: 0, max: 2, rotulo: '0–2 h', legenda: 'até 2 h' },
  { id: 'verde', cor: '#1f9d55', min: 2, max: 4, rotulo: '2–4 h', legenda: '2–4 h' },
  { id: 'amarelo', cor: '#e5b000', min: 4, max: 6, rotulo: '4–6 h', legenda: '4–6 h' },
  { id: 'vermelho', cor: '#e03131', min: 6, max: 8, rotulo: '6–8 h', legenda: '6–8 h' },
  { id: 'roxo', cor: '#9b4de0', min: 8, max: Infinity, rotulo: 'acima de 8 h', legenda: 'mais de 8 h' },
];

export const TEMAS = {
  escuro: {
    fundo: '#0d1117', borda: '#3d444d', texto: '#e6edf3', suave: '#9198a1', vazio: '#21262d', vazioBorda: '#30363d',
  },
  claro: {
    fundo: '#ffffff', borda: '#d1d9e0', texto: '#1f2328', suave: '#59636e', vazio: '#ebeef1', vazioBorda: '#dde2e7',
  },
};

const FONTE = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Faixa de um valor em horas; null para 0 (quadrado vazio). */
export function faixaDe(horas) {
  const h = Number(horas) || 0;
  if (h <= 0) return null;
  return FAIXAS.find((f) => h > f.min && h <= f.max) ?? FAIXAS[FAIXAS.length - 1];
}

export function corDe(horas, tema = TEMAS.escuro) {
  return faixaDe(horas)?.cor ?? tema.vazio;
}

/** "AAAA-MM-DD" de hoje no fuso de Cuiabá. */
export function hojeEmCuiaba(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

// Datas como dias de calendário puros (UTC meia-noite), para não depender do fuso da máquina.
function paraData(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}
function paraIso(data) {
  return data.toISOString().slice(0, 10);
}
function somaDias(data, n) {
  return new Date(data.getTime() + n * 86400000);
}

export function formatarNumero(n, casas = 1) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 }).format(n);
}

export function formatarDuracao(horas) {
  const totalMin = Math.round((Number(horas) || 0) * 60);
  if (totalMin === 0) return 'sem uso';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatarDataBR(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

function dataLonga(iso) {
  const data = paraData(iso);
  return `${DIAS_SEMANA[data.getUTCDay()]}, ${data.getUTCDate()} de ${MESES[data.getUTCMonth()]}. de ${data.getUTCFullYear()}`;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Normaliza e valida o JSON de horas. Ignora chaves inválidas e valores negativos. */
export function normalizarHoras(bruto) {
  const saida = {};
  for (const [dia, valor] of Object.entries(bruto ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) continue;
    const h = Number(valor);
    if (!Number.isFinite(h) || h < 0) continue;
    saida[dia] = Math.min(h, 24);
  }
  return saida;
}

/**
 * Monta a grade de 53 semanas x 7 dias terminando em `hoje` (coluna da direita contém hoje).
 * Retorna as semanas (colunas) com os dias e os totais.
 */
export function montarAno(horasBrutas, hoje) {
  const horas = normalizarHoras(horasBrutas);
  const fim = paraData(hoje);
  const inicioGrade = somaDias(fim, -(52 * 7 + fim.getUTCDay())); // domingo de 52 semanas atrás
  const semanas = [];
  const dias = [];
  for (let s = 0; s < 53; s++) {
    const semana = [];
    for (let d = 0; d < 7; d++) {
      const data = somaDias(inicioGrade, s * 7 + d);
      if (data > fim) break;
      const iso = paraIso(data);
      const h = horas[iso] ?? 0;
      const dia = { iso, semana: s, diaSemana: d, horas: h, faixa: faixaDe(h) };
      semana.push(dia);
      dias.push(dia);
    }
    semanas.push(semana);
  }
  const total = dias.reduce((acc, d) => acc + d.horas, 0);
  const ativos = dias.filter((d) => d.horas > 0);
  const contagem = Object.fromEntries(FAIXAS.map((f) => [f.id, 0]));
  for (const d of ativos) contagem[d.faixa.id] += 1;
  return {
    semanas,
    dias,
    inicio: paraIso(inicioGrade),
    fim: hoje,
    total,
    diasAtivos: ativos.length,
    media: ativos.length ? total / ativos.length : 0,
    contagem,
  };
}

function cabecalhoSvg(largura, altura, titulo, descricao, tema, estilos) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-labelledby="titulo desc">
<title id="titulo">${esc(titulo)}</title>
<desc id="desc">${esc(descricao)}</desc>
<style>
  text { font-family: ${FONTE}; fill: ${tema.texto}; }
  .suave { fill: ${tema.suave}; }
${estilos}
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<rect x="0.5" y="0.5" width="${largura - 1}" height="${altura - 1}" rx="10" fill="${tema.fundo}" stroke="${tema.borda}"/>
`;
}

function totalTexto(total) {
  return total >= 100 ? formatarNumero(Math.round(total), 0) : formatarNumero(total, 1);
}

/** SVG do quadro anual. */
export function gerarQuadroSvg(horasBrutas, { hoje, inicioContagem, tema = 'escuro' } = {}) {
  const t = TEMAS[tema];
  const ano = montarAno(horasBrutas, hoje);
  const passo = 14;
  const lado = 11;
  const esquerda = 44;
  const topoGrade = 92;
  const largura = esquerda + 53 * passo + 20;
  const altura = topoGrade + 7 * passo + 62;
  const totalFmt = totalTexto(ano.total);
  const titulo = `${totalFmt} h no GitHub no último ano`;
  const descricao = `Quadro de horas de uso do GitHub por dia, de ${formatarDataBR(ano.inicio)} a ${formatarDataBR(hoje)}. ${ano.diasAtivos} dias com uso.`;

  const estilos = `  .q { animation: surgir .5s ease-out both; }
  @keyframes surgir { from { opacity: 0; } to { opacity: 1; } }
  .hoje { animation: pulsar 2.4s ease-in-out 1.2s infinite; }
  @keyframes pulsar { 0%, 100% { stroke-opacity: 1; } 50% { stroke-opacity: .25; } }`;

  let svg = cabecalhoSvg(largura, altura, titulo, descricao, t, estilos);

  // Título com o total
  svg += `<text x="20" y="40" data-total="${ano.total.toFixed(4)}"><tspan font-size="26" font-weight="700">${esc(totalFmt)} h</tspan><tspan dx="10" font-size="14" class="suave">no GitHub no último ano · ${ano.diasAtivos} ${ano.diasAtivos === 1 ? 'dia ativo' : 'dias ativos'}</tspan></text>\n`;

  const notas = [];
  if (inicioContagem && inicioContagem > ano.inicio) notas.push(`contagem iniciada em ${formatarDataBR(inicioContagem)}`);
  notas.push(`atualizado em ${formatarDataBR(hoje)}`);
  svg += `<text x="${largura - 20}" y="40" font-size="12" class="suave" text-anchor="end" data-nota="cabecalho">${esc(notas.join(' · '))}</text>\n`;

  // Meses
  let ultimoMes = -1;
  let ultimaColuna = -10;
  ano.semanas.forEach((semana, s) => {
    const primeiro = semana[0];
    if (!primeiro) return;
    const mes = paraData(primeiro.iso).getUTCMonth();
    if (mes !== ultimoMes) {
      if (s - ultimaColuna >= 3 && !(s === 0 && paraData(primeiro.iso).getUTCDate() > 21)) {
        svg += `<text x="${esquerda + s * passo}" y="${topoGrade - 8}" font-size="11" class="suave">${MESES[mes]}</text>\n`;
        ultimaColuna = s;
      }
      ultimoMes = mes;
    }
  });

  // Dias da semana
  [[1, 'seg'], [3, 'qua'], [5, 'sex']].forEach(([d, nome]) => {
    svg += `<text x="${esquerda - 8}" y="${topoGrade + d * passo + 9}" font-size="10" class="suave" text-anchor="end">${nome}</text>\n`;
  });

  // Quadrados
  svg += '<g data-grade="anual">\n';
  for (const dia of ano.dias) {
    const x = esquerda + dia.semana * passo;
    const y = topoGrade + dia.diaSemana * passo;
    const cor = dia.faixa ? dia.faixa.cor : t.vazio;
    const borda = dia.faixa ? '' : ` stroke="${t.vazioBorda}" stroke-width="1"`;
    const ehHoje = dia.iso === hoje;
    const extra = ehHoje ? ` class="q hoje" stroke="${t.texto}" stroke-width="1.5"` : ` class="q"${borda}`;
    const atraso = (dia.semana * 0.018).toFixed(3);
    svg += `<rect x="${x}" y="${y}" width="${lado}" height="${lado}" rx="2.5" fill="${cor}"${extra} style="animation-delay:${atraso}s" data-dia="${dia.iso}" data-horas="${dia.horas}" data-faixa="${dia.faixa?.id ?? 'vazio'}"><title>${esc(dataLonga(dia.iso))}: ${esc(formatarDuracao(dia.horas))}</title></rect>\n`;
  }
  svg += '</g>\n';

  // Legenda
  const yLeg = topoGrade + 7 * passo + 26;
  let x = esquerda;
  const itens = [{ cor: t.vazio, texto: 'sem uso', borda: t.vazioBorda, id: 'vazio' }, ...FAIXAS.map((f) => ({ cor: f.cor, texto: f.legenda, id: f.id }))];
  svg += '<g data-legenda="faixas">\n';
  for (const item of itens) {
    const borda = item.borda ? ` stroke="${item.borda}"` : '';
    svg += `<rect x="${x}" y="${yLeg - 10}" width="${lado}" height="${lado}" rx="2.5" fill="${item.cor}"${borda} data-legenda-faixa="${item.id}"/>`;
    svg += `<text x="${x + lado + 6}" y="${yLeg}" font-size="12" class="suave">${esc(item.texto)}</text>\n`;
    x += lado + 6 + 6.5 * item.texto.length + 24;
  }
  svg += '</g>\n';
  if (ano.diasAtivos === 0) {
    svg += `<text x="${largura - 20}" y="${yLeg}" font-size="12" class="suave" text-anchor="end" data-nota="vazio">ainda sem horas registradas</text>\n`;
  }
  svg += '</svg>\n';
  return svg;
}

/** SVG do gráfico de barras: dias do último ano em cada faixa de cor. */
export function gerarGraficoSvg(horasBrutas, { hoje, tema = 'escuro' } = {}) {
  const t = TEMAS[tema];
  const ano = montarAno(horasBrutas, hoje);
  const largura = 44 + 53 * 14 + 20;
  const altura = 270;
  const topo = 76;
  const base = altura - 52;
  const alturaMax = base - topo - 22;
  const maior = Math.max(1, ...Object.values(ano.contagem));
  const areaX = 44;
  const areaL = largura - areaX - 24;
  const coluna = areaL / FAIXAS.length;
  const barra = Math.min(84, coluna * 0.62);

  const titulo = 'Dias do último ano em cada faixa de horas';
  const mediaTexto = ano.diasAtivos
    ? `média de ${formatarDuracao(ano.media)} por dia ativo`
    : 'média por dia ativo: sem dados ainda';
  const descricao = `${titulo}. ${FAIXAS.map((f) => `${f.rotulo}: ${ano.contagem[f.id]} dias`).join('; ')}. ${mediaTexto}.`;

  const estilos = `  .barra { transform-box: fill-box; transform-origin: 50% 100%; animation: crescer .9s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes crescer { from { transform: scaleY(0); } to { transform: scaleY(1); } }
  .valor { animation: surgir .4s ease-out both; }
  @keyframes surgir { from { opacity: 0; } to { opacity: 1; } }`;

  let svg = cabecalhoSvg(largura, altura, titulo, descricao, t, estilos);
  svg += `<text x="20" y="36" font-size="16" font-weight="600">Dias por faixa de horas</text>\n`;
  svg += `<text x="20" y="56" font-size="12" class="suave">quantos dias do último ano caíram em cada cor do quadro</text>\n`;
  // Média: número em destaque à direita
  const mediaNum = ano.diasAtivos ? formatarNumero(ano.media, 1) : '–';
  svg += `<text x="${largura - 20}" y="38" font-size="22" font-weight="700" text-anchor="end" data-media="${ano.media.toFixed(4)}">${esc(mediaNum)} h</text>\n`;
  svg += `<text x="${largura - 20}" y="56" font-size="12" class="suave" text-anchor="end">média por dia ativo · ${ano.diasAtivos} ${ano.diasAtivos === 1 ? 'dia' : 'dias'}</text>\n`;

  // Linha de base
  svg += `<line x1="${areaX}" y1="${base + 0.5}" x2="${areaX + areaL}" y2="${base + 0.5}" stroke="${t.borda}" stroke-width="1"/>\n`;

  FAIXAS.forEach((f, i) => {
    const n = ano.contagem[f.id];
    const h = n === 0 ? 0 : Math.max(4, (n / maior) * alturaMax);
    const cx = areaX + coluna * i + coluna / 2;
    const x = cx - barra / 2;
    const atraso = (i * 0.08).toFixed(2);
    if (h > 0) {
      // retângulo com topo arredondado e base reta
      const r = Math.min(4, h / 2);
      const y = base - h;
      const d = `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + barra - r} Q${x + barra},${y} ${x + barra},${y + r} V${base} Z`;
      svg += `<path class="barra" d="${d}" fill="${f.cor}" style="animation-delay:${atraso}s" data-barra="${f.id}" data-dias="${n}"><title>${esc(f.rotulo)}: ${n} ${n === 1 ? 'dia' : 'dias'}</title></path>\n`;
    } else {
      svg += `<rect x="${x}" y="${base - 2}" width="${barra}" height="2" fill="${f.cor}" opacity=".5" data-barra="${f.id}" data-dias="0"><title>${esc(f.rotulo)}: 0 dias</title></rect>\n`;
    }
    svg += `<text class="valor" x="${cx}" y="${base - h - 8}" font-size="14" font-weight="700" text-anchor="middle" style="animation-delay:${(0.5 + i * 0.08).toFixed(2)}s" data-valor="${f.id}">${n}</text>\n`;
    // eixo: amostra de cor + faixa
    const inicioRotulo = cx - (15 + 6.5 * f.rotulo.length) / 2;
    svg += `<rect x="${inicioRotulo}" y="${base + 14}" width="10" height="10" rx="2" fill="${f.cor}"/>`;
    svg += `<text x="${inicioRotulo + 15}" y="${base + 23}" font-size="12" class="suave">${esc(f.rotulo)}</text>\n`;
  });
  if (ano.diasAtivos === 0) {
    svg += `<text x="${largura / 2}" y="${topo + alturaMax / 2 + 10}" font-size="13" class="suave" text-anchor="middle" data-nota="vazio">as barras crescem conforme as horas forem contadas</text>\n`;
  }
  svg += `<text x="${areaX + areaL}" y="${altura - 12}" font-size="11" class="suave" text-anchor="end">altura da barra = número de dias</text>\n`;
  svg += '</svg>\n';
  return svg;
}
