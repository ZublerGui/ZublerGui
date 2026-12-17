// Cabeçalho animado do README (SVG com CSS, sem JavaScript e sem serviços externos).
import { FAIXAS, TEMAS } from './quadro.mjs';

const FONTE = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'Cascadia Code', Consolas, 'Liberation Mono', monospace";

export function gerarCabecalhoSvg({ tema = 'escuro' } = {}) {
  const t = TEMAS[tema];
  const largura = 802;
  const altura = 168;
  const cores = FAIXAS.map((f) => f.cor);

  // Mosaico de quadradinhos à direita, nas cores das faixas, acendendo em onda.
  let mosaico = '';
  const colunas = 9;
  const linhas = 7;
  for (let c = 0; c < colunas; c++) {
    for (let l = 0; l < linhas; l++) {
      // padrão determinístico (sem Math.random) para o SVG não mudar a cada geração
      const v = (c * 7 + l * 3 + ((c * l) % 5)) % 11;
      const cor = v < 5 ? cores[v] : t.vazio;
      const atraso = ((c + l) * 0.12).toFixed(2);
      const x = 588 + c * 21;
      const y = 22 + l * 18.5;
      mosaico += `<rect class="m" x="${x}" y="${y}" width="15" height="15" rx="3" fill="${cor}" style="animation-delay:${atraso}s"/>`;
    }
    mosaico += '\n';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-labelledby="t d">
<title id="t">Guilherme Zubler</title>
<desc id="d">Desenvolvedor Júnior Full Stack em Sinop, Mato Grosso.</desc>
<style>
  .nome { font: 700 40px ${FONTE}; fill: ${t.texto}; stroke: ${t.texto}; stroke-width: .6;
          stroke-dasharray: 520; stroke-dashoffset: 520; fill-opacity: 0;
          animation: tracar 1.6s ease-out forwards, preencher .6s ease-out 1.1s forwards; }
  @keyframes tracar { to { stroke-dashoffset: 0; } }
  @keyframes preencher { to { fill-opacity: 1; stroke-width: 0; } }
  .papel { font: 500 16px ${FONTE}; fill: ${t.suave}; opacity: 0; animation: subir .7s ease-out 1.2s forwards; }
  .codigo { font: 13px ${MONO}; fill: ${t.suave}; opacity: 0; animation: subir .7s ease-out 1.6s forwards; }
  .destaque { fill: ${cores[0]}; }
  @keyframes subir { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  .cursor { fill: ${cores[0]}; animation: piscar 1s steps(1) 2.2s infinite; opacity: 0; }
  @keyframes piscar { 50% { opacity: 1; } }
  .m { animation: onda 3.2s ease-in-out infinite; }
  @keyframes onda { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  .linha { stroke-dasharray: 470; stroke-dashoffset: 470; animation: tracar 1.2s ease-out .6s forwards; }
  @media (prefers-reduced-motion: reduce) {
    .nome, .papel, .codigo, .linha { animation: none; opacity: 1; fill-opacity: 1; stroke-width: 0; stroke-dashoffset: 0; }
    .m, .cursor { animation: none; }
  }
</style>
<rect x="0.5" y="0.5" width="${largura - 1}" height="${altura - 1}" rx="12" fill="${t.fundo}" stroke="${t.borda}"/>
<text class="nome" x="32" y="70">Guilherme Zubler</text>
<line class="linha" x1="32" y1="88" x2="500" y2="88" stroke="${cores[0]}" stroke-width="3" stroke-linecap="round"/>
<text class="papel" x="32" y="118">Desenvolvedor Júnior Full Stack · Sinop, Mato Grosso</text>
<text class="codigo" x="32" y="145"><tspan class="destaque">$</tspan> transformando estudos em projetos reais</text>
<rect class="cursor" x="352" y="134" width="8" height="14"/>
${mosaico}</svg>
`;
}
