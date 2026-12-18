// Parte do GitHub Desktop: gravador (gravador.ps1) e host de Native Messaging (host.ps1).
// Rodam com o PowerShell do Windows (powershell.exe) ou o PowerShell 7 (pwsh, como no CI do Ubuntu).
import { test as base, expect } from '@playwright/test';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { diaEmCuiaba } from '../extension/tempo.js';
import { registrar, sensores, test as testExtensao } from './apoio/extensao.js';

const PASTA = resolve('desktop');
const POWERSHELL = ['powershell.exe', 'pwsh'].find((exe) => spawnSync(exe, ['-NoProfile', '-Command', 'exit 0']).status === 0);
// O próprio PowerShell que roda o script: com certeza está aberto. (No Linux o Node aparece como "MainThread".)
const PROCESSO_ABERTO = POWERSHELL?.replace(/\.exe$/, '');
const PROCESSO_FECHADO = 'processo-que-nao-existe-horas';

const test = base.extend({
  // eslint-disable-next-line no-empty-pattern
  dados: async ({}, use) => {
    const pasta = await mkdtemp(join(tmpdir(), 'horas-desktop-'));
    await use(pasta);
    await rm(pasta, { recursive: true, force: true });
  },
});

function rodar(script, args, env, entrada) {
  return new Promise((ok, erro) => {
    const p = spawn(POWERSHELL, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(PASTA, script), ...args], {
      env: { ...process.env, ...env },
    });
    const saida = [];
    const erros = [];
    p.stdout.on('data', (c) => saida.push(c));
    p.stderr.on('data', (c) => erros.push(c));
    p.on('error', erro);
    p.on('close', (codigo) => ok({ codigo, saida: Buffer.concat(saida), erros: Buffer.concat(erros).toString() }));
    p.stdin.end(entrada ?? Buffer.alloc(0));
  });
}

/** Fala com o host como o Chrome fala: 4 bytes de tamanho + JSON, nos dois sentidos. */
async function perguntarHost(env, msg) {
  const corpo = Buffer.from(JSON.stringify(msg));
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32LE(corpo.length);
  const { codigo, saida, erros } = await rodar('host.ps1', [], env, Buffer.concat([tamanho, corpo]));
  expect(erros).toBe('');
  expect(codigo).toBe(0);
  expect(saida.readUInt32LE(0)).toBe(saida.length - 4); // nada além da resposta na saída
  return JSON.parse(saida.subarray(4).toString('utf8'));
}

const diaUtc = (ms) => new Date(ms).toISOString().slice(0, 10);

test.describe('GitHub Desktop (PowerShell)', () => {
  test.skip(!POWERSHELL, 'PowerShell não encontrado');

  test('scripts sem erro de sintaxe', async () => {
    const arquivos = (await readdir(PASTA)).filter((n) => n.endsWith('.ps1'));
    expect(arquivos.sort()).toEqual(['comum.ps1', 'desinstalar.ps1', 'gravador.ps1', 'host.ps1', 'instalar.ps1']);
    for (const nome of arquivos) {
      const r = spawnSync(POWERSHELL, ['-NoProfile', '-Command',
        `$e = $null; [void][System.Management.Automation.Language.Parser]::ParseFile('${join(PASTA, nome)}', [ref]$null, [ref]$e); $e.Count`]);
      expect(r.stdout.toString().trim(), nome).toBe('0');
    }
  });

  test('gravador anota trechos só com o Desktop aberto e a tela desbloqueada', async ({ dados }) => {
    const env = { HORAS_GITHUB_DIR: dados, HORAS_GITHUB_PROCESSO: PROCESSO_ABERTO, HORAS_GITHUB_BLOQUEIO: PROCESSO_FECHADO };
    const amostra = (extra = {}) => rodar('gravador.ps1', ['-UmaVez'], { ...env, ...extra });
    const linhas = async () => {
      const nomes = (await readdir(dados)).filter((n) => n.startsWith('desktop-'));
      const texto = (await Promise.all(nomes.map((n) => readFile(join(dados, n), 'utf8')))).join('');
      return texto.split(/\r?\n/).filter(Boolean).map((l) => l.split(' ').map(Number));
    };

    await amostra(); // primeira amostra: só marca o instante
    expect(await linhas()).toEqual([]);
    await amostra(); // segunda: anota o trecho entre as duas
    const [[a, b]] = await linhas();
    expect(b).toBeGreaterThan(a);
    expect(b - a).toBeLessThan(30_000);

    // Tela bloqueada (LogonUI aberto): não anota e recomeça do zero.
    await amostra({ HORAS_GITHUB_BLOQUEIO: PROCESSO_ABERTO });
    await amostra();
    expect(await linhas()).toHaveLength(1);

    // Desktop fechado: não anota.
    await amostra({ HORAS_GITHUB_PROCESSO: PROCESSO_FECHADO });
    await amostra({ HORAS_GITHUB_PROCESSO: PROCESSO_FECHADO });
    expect(await linhas()).toHaveLength(1);

    // Buraco grande (PC dormindo): a amostra seguinte não conta o buraco.
    await writeFile(join(dados, 'ultima-amostra.txt'), String(Date.now() - 10 * 60_000));
    await amostra();
    expect(await linhas()).toHaveLength(1);
  });

  test('host responde no protocolo do Native Messaging com os trechos juntos', async ({ dados }) => {
    const t = Date.now() - 10 * 60_000;
    await writeFile(join(dados, `desktop-${diaUtc(t)}.txt`), [
      `${t} ${t + 30_000}`, `${t + 30_000} ${t + 60_000}`, `${t + 200_000} ${t + 230_000}`, 'linha estragada', '',
    ].join('\r\n'));
    await writeFile(join(dados, 'desktop-2001-01-01.txt'), '978350000000 978350030000\n'); // antigo: ignorado

    const env = { HORAS_GITHUB_DIR: dados, HORAS_GITHUB_PROCESSO: PROCESSO_FECHADO, HORAS_GITHUB_BLOQUEIO: PROCESSO_FECHADO };
    expect(await perguntarHost(env, { tipo: 'desktop', desde: 0 })).toEqual({
      ok: true, versao: 1, rodando: false, trechos: [[t, t + 60_000], [t + 200_000, t + 230_000]],
    });
    // Só o que terminou depois de `desde`.
    expect((await perguntarHost(env, { tipo: 'desktop', desde: t + 100_000 })).trechos).toEqual([[t + 200_000, t + 230_000]]);
    // Desktop aberto agora.
    expect((await perguntarHost({ ...env, HORAS_GITHUB_PROCESSO: PROCESSO_ABERTO }, { desde: t })).rodando).toBe(true);
    // Aberto mas com a tela bloqueada: não conta.
    expect((await perguntarHost({ ...env, HORAS_GITHUB_PROCESSO: PROCESSO_ABERTO, HORAS_GITHUB_BLOQUEIO: PROCESSO_ABERTO }, {})).rodando).toBe(false);
  });
});

// Ponta a ponta de verdade: o Chromium abre o host.cmd pelo registro do Windows.
// Mexe no HKCU (chaves do Chromium/Chrome for Testing, não as do Google Chrome) e desfaz no fim.
// Rodar com: HORAS_E2E_NATIVO=1 npx playwright test desktop
testExtensao.describe('Native Messaging de verdade (Windows)', () => {
  testExtensao.skip(process.platform !== 'win32' || !process.env.HORAS_E2E_NATIVO, 'só no Windows, com HORAS_E2E_NATIVO=1');
  const raiz = join(tmpdir(), `horas-e2e-${process.pid}`);
  const chaves = ['Software\\Chromium\\NativeMessagingHosts', 'Software\\Google\\Chrome for Testing\\NativeMessagingHosts'];
  testExtensao.use({ envExtra: { HORAS_GITHUB_DIR: join(raiz, 'dados'), HORAS_GITHUB_PROCESSO: 'powershell' } });

  testExtensao('extensão recebe do host os trechos do Desktop e conta uma vez só', async ({ worker }) => {
    const id = new URL(worker.url()).host;
    const destino = join(raiz, 'programa com espaço');
    const ps = (script, args) => spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(PASTA, script), ...args], { encoding: 'utf8' });
    const instalado = ps('instalar.ps1', ['-IdExtensao', id, '-Destino', destino, '-ChavesRegistro', chaves.join(','), '-SemGravador']);
    expect(instalado.status, instalado.stderr + instalado.stdout).toBe(0);
    try {
      const t = Date.now() - 5 * 60_000;
      const { mkdir } = await import('node:fs/promises');
      await mkdir(join(raiz, 'dados'), { recursive: true });
      await writeFile(join(raiz, 'dados', `desktop-${diaUtc(t)}.txt`), `${t} ${t + 30_000}\r\n${t + 30_000} ${t + 90_000}\r\n`);

      await sensores(worker, { desktopFalso: null }); // usa o Native Messaging de verdade
      const r = await registrar(worker, { desktop: true });
      expect(r.desktop).toMatchObject({ instalado: true, rodando: true, erro: null });
      expect(r.motivo).toBe('Desktop');
      const dia = diaEmCuiaba(t);
      const antes = r.dias[dia];
      expect(antes).toBeGreaterThanOrEqual(90);
      // Perguntar de novo não soma de novo.
      const r2 = await registrar(worker, { desktop: true });
      expect(r2.dias[dia] - antes).toBeLessThan(5);
    } finally {
      const removido = ps('desinstalar.ps1', ['-Destino', destino, '-ChavesRegistro', chaves.join(',')]);
      expect(removido.status, removido.stderr).toBe(0);
      await rm(raiz, { recursive: true, force: true });
    }
  });
});
