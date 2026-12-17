#!/usr/bin/env node
// Lê data/hours.json e gera os SVGs do README em assets/.
//
// Uso:
//   node scripts/gerar-quadro.mjs
//   node scripts/gerar-quadro.mjs --dados tests/fixtures/horas-exemplo.json --saida exemplo --hoje 2026-12-17
//
// Opções:
//   --dados <arquivo>   JSON { "AAAA-MM-DD": horas } (padrão: data/hours.json)
//   --config <arquivo>  JSON { "inicioContagem": "AAAA-MM-DD" } (padrão: data/config.json)
//   --saida <pasta>     onde gravar os SVGs (padrão: assets)
//   --hoje <AAAA-MM-DD> fixa o "hoje" (padrão: hoje em America/Cuiaba)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarGraficoSvg, gerarQuadroSvg, hojeEmCuiaba } from './quadro.mjs';
import { gerarCabecalhoSvg } from './cabecalho.mjs';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function lerArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      args[a.slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

async function lerJson(caminho, padrao) {
  try {
    const texto = await readFile(caminho, 'utf8');
    return texto.trim() ? JSON.parse(texto) : padrao;
  } catch (erro) {
    if (erro.code === 'ENOENT') return padrao;
    throw erro;
  }
}

async function gravarSeMudou(caminho, conteudo) {
  const atual = await readFile(caminho, 'utf8').catch(() => null);
  if (atual === conteudo) return false;
  await writeFile(caminho, conteudo, 'utf8');
  return true;
}

export async function gerar({ dados, config, saida, hoje } = {}) {
  const arquivoDados = resolve(raiz, dados ?? 'data/hours.json');
  const arquivoConfig = resolve(raiz, config ?? 'data/config.json');
  const pasta = resolve(raiz, saida ?? 'assets');
  const dia = hoje ?? hojeEmCuiaba();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error(`--hoje inválido: ${dia}`);

  const horas = await lerJson(arquivoDados, {});
  const cfg = await lerJson(arquivoConfig, {});
  const inicioContagem = cfg.inicioContagem ?? Object.keys(horas).sort()[0] ?? dia;

  await mkdir(pasta, { recursive: true });
  const arquivos = {};
  for (const tema of ['escuro', 'claro']) {
    arquivos[`quadro-horas-${tema}.svg`] = gerarQuadroSvg(horas, { hoje: dia, inicioContagem, tema });
    arquivos[`grafico-faixas-${tema}.svg`] = gerarGraficoSvg(horas, { hoje: dia, tema });
    arquivos[`cabecalho-${tema}.svg`] = gerarCabecalhoSvg({ tema });
  }
  const mudaram = [];
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    if (await gravarSeMudou(join(pasta, nome), conteudo)) mudaram.push(nome);
  }
  return { pasta, hoje: dia, arquivos: Object.keys(arquivos), mudaram };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = lerArgs(process.argv.slice(2));
  gerar(args)
    .then((r) => {
      console.log(`SVGs gerados em ${r.pasta} (hoje = ${r.hoje}).`);
      console.log(r.mudaram.length ? `Alterados: ${r.mudaram.join(', ')}` : 'Nenhum arquivo mudou.');
    })
    .catch((erro) => {
      console.error(erro.message);
      process.exit(1);
    });
}
