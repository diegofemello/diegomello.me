import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const TETOS = { primeiraTela: 100_000, jsInicial: 30_000, pacote3d: 200_000 };

/** Devolve uma linha por teto estourado (bytes gzip). Lista vazia = dentro do orçamento. */
export function avaliarOrcamento(medidas, tetos = TETOS) {
  return Object.keys(TETOS)
    .filter((chave) => medidas[chave] > tetos[chave])
    .map((chave) => `${chave}: ${medidas[chave]} bytes gzip, teto ${tetos[chave]}`);
}

const gzip = (buffer) => gzipSync(buffer, { level: 9 }).length;
const nomeLocal = (referencia) => referencia.split(/[?#]/)[0].replace(/^\.?\//, '');

function importacoesEstaticas(codigo) {
  const achados = [];
  const regex = /(?:^|[;}\s,])(?:import|export)\s*(?:[^'"()]*?\bfrom\s*)?["']([^"']+\.js)["']/g;
  for (const m of codigo.matchAll(regex)) achados.push(m[1]);
  return achados;
}

/** Mede o `dist/` da home: primeira tela, JS inicial (sem 3D) e pacote 3D, em bytes gzip. */
export function medir(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const arquivos = new Map();
  const ler = (relativo) => {
    const caminho = join(dist, relativo);
    if (!existsSync(caminho)) return null;
    if (!arquivos.has(relativo)) arquivos.set(relativo, readFileSync(caminho));
    return arquivos.get(relativo);
  };

  const iniciaisJs = new Set();
  const visitar = (relativo) => {
    if (iniciaisJs.has(relativo)) return;
    const conteudo = ler(relativo);
    if (!conteudo) return;
    iniciaisJs.add(relativo);
    const pasta = relativo.includes('/') ? relativo.slice(0, relativo.lastIndexOf('/') + 1) : '';
    for (const alvo of importacoesEstaticas(conteudo.toString('utf8'))) {
      visitar(alvo.startsWith('/') ? nomeLocal(alvo) : `${pasta}${nomeLocal(alvo)}`.replace(/[^/]+\/\.\.\//g, ''));
    }
  };

  let jsInline = 0;
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const src = /\bsrc="([^"]+)"/.exec(m[1]);
    if (src) visitar(nomeLocal(src[1]));
    else if (!/type="application\/ld\+json"/.test(m[1])) {
      jsInline += gzip(Buffer.from(m[2]));
      for (const alvo of importacoesEstaticas(m[2])) visitar(nomeLocal(alvo));
    }
  }
  for (const m of html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)) visitar(nomeLocal(m[1]));

  const jsInicial = jsInline + [...iniciaisJs].reduce((soma, f) => soma + gzip(ler(f)), 0);

  let recursos = 0;
  for (const m of html.matchAll(/<link\b[^>]*rel="(?:stylesheet|preload)"[^>]*>/g)) {
    const href = /href="([^"]+)"/.exec(m[0]);
    const dados = href ? ler(nomeLocal(href[1])) : null;
    if (dados) recursos += gzip(dados);
  }
  const primeiraTela = gzip(Buffer.from(html)) + recursos + jsInicial;

  const pasta3d = join(dist, '_astro');
  let pacote3d = 0;
  if (existsSync(pasta3d)) {
    for (const nome of readdirSync(pasta3d)) {
      if (nome.endsWith('.js') && !iniciaisJs.has(`_astro/${nome}`)) pacote3d += gzip(readFileSync(join(pasta3d, nome)));
    }
  }
  return { primeiraTela, jsInicial, pacote3d };
}

function tetosDoAmbiente() {
  const bruto = process.env.ORCAMENTO_TETOS;
  if (!bruto) return TETOS;
  return { ...TETOS, ...JSON.parse(bruto) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raiz = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
  const tetos = tetosDoAmbiente();
  const medidas = medir(raiz);
  console.log('orçamento (bytes gzip)');
  for (const chave of Object.keys(TETOS)) {
    console.log(`  ${chave.padEnd(13)} ${String(medidas[chave]).padStart(8)} / ${String(tetos[chave]).padStart(8)}`);
  }
  const estouros = avaliarOrcamento(medidas, tetos);
  if (estouros.length > 0) {
    console.error(`orçamento estourado:\n  ${estouros.join('\n  ')}`);
    process.exit(1);
  }
  console.log('orçamento ok');
}
