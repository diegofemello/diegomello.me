import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/**
 * Orçamento em bytes gzip. `pacote3d` é o NÚCLEO 3D: o JS não inicial que não pertence com exclusividade a um
 * capítulo (o que o JS inicial alcança sem entrar num capítulo, o que 2 ou mais capítulos importam e o que ninguém
 * importa). Cada capítulo registrado em `src/tres/capitulos/registro.ts` tem o teto `capitulo`: o chunk de entrada
 * dele mais os chunks que só ele importa, por imports estáticos e dinâmicos. O grafo vem do conteúdo dos chunks em
 * `dist/_astro`; o único mapeamento é o do chunk de entrada (`<módulo>.<hash>.js`) de cada capítulo.
 */
export const TETOS = { primeiraTela: 100_000, jsInicial: 30_000, pacote3d: 200_000 };
export const TETO_DO_CAPITULO = 40_000;
export const HOMES = ['index.html', 'en/index.html'];
const FONTES = /\.(?:woff2?|ttf|otf)$/i;

/** Devolve uma linha por teto estourado (bytes gzip), com o nome do capítulo. Lista vazia = dentro do orçamento. */
export function avaliarOrcamento(medidas, tetos = TETOS) {
  const geral = Object.keys(TETOS)
    .filter((chave) => medidas[chave] > tetos[chave])
    .map((chave) => `${chave}${chave === 'pacote3d' ? ' (núcleo 3D)' : ''}: ${medidas[chave]} bytes gzip, teto ${tetos[chave]}`);
  const tetoDoCapitulo = tetos.capitulo ?? TETO_DO_CAPITULO;
  const porCapitulo = Object.entries(medidas.capitulos ?? {})
    .filter(([, bytes]) => bytes > tetoDoCapitulo)
    .map(([id, bytes]) => `capítulo ${id}: ${bytes} bytes gzip, teto ${tetoDoCapitulo}`);
  return [...geral, ...porCapitulo];
}

const gzip = (buffer) => gzipSync(buffer, { level: 9 }).length;

const ehLocal = (referencia) =>
  referencia !== '' && !referencia.startsWith('#') && !referencia.startsWith('//') && !/^[a-z][a-z0-9+.-]*:/i.test(referencia);

function resolver(origem, referencia) {
  const limpa = referencia.split(/[?#]/)[0];
  if (limpa.startsWith('/')) return limpa.slice(1);
  return posix.normalize(posix.join(posix.dirname(origem), limpa));
}

function importacoesEstaticas(codigo) {
  const achados = [];
  const regex = /(?:^|[;}\s,])(?:import|export)\s*(?:[^'"()]*?\bfrom\s*)?["']([^"']+\.js)["']/g;
  for (const m of codigo.matchAll(regex)) achados.push(m[1]);
  return achados;
}

function urlsDoCss(css) {
  return [...css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map((m) => m[2]);
}

/**
 * Mede uma página do `dist/` em bytes gzip. `primeiraTela` = HTML + CSS + fontes dos `@font-face`;
 * `jsInicial` = scripts da página e seus imports estáticos; `pacote3d` = o núcleo 3D e `capitulos` = bytes de cada
 * capítulo de `capitulos` (`[{ id, modulo }]`), conforme a repartição descrita em `TETOS`. Sem capítulos, o núcleo
 * é todo o JS não inicial.
 * Lança se uma referência local do HTML, do CSS ou de um import estático não existir no `dist`.
 */
export function medir(dist, pagina = 'index.html', capitulos = []) {
  const html = readFileSync(join(dist, pagina), 'utf8');
  const cache = new Map();
  const ler = (relativo, origem) => {
    const caminho = join(dist, relativo);
    if (!existsSync(caminho)) throw new Error(`referência inexistente: ${relativo} (citada em ${origem})`);
    if (!cache.has(relativo)) cache.set(relativo, readFileSync(caminho));
    return cache.get(relativo);
  };

  const iniciaisJs = new Set();
  const visitarJs = (relativo, origem) => {
    if (iniciaisJs.has(relativo)) return;
    const conteudo = ler(relativo, origem);
    iniciaisJs.add(relativo);
    for (const alvo of importacoesEstaticas(conteudo.toString('utf8'))) visitarJs(resolver(relativo, alvo), relativo);
  };

  let jsInline = 0;
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const src = /\bsrc="([^"]+)"/.exec(m[1]);
    if (src) {
      if (ehLocal(src[1])) visitarJs(resolver(pagina, src[1]), pagina);
    } else if (!/type="application\/ld\+json"/.test(m[1])) {
      jsInline += gzip(Buffer.from(m[2]));
      for (const alvo of importacoesEstaticas(m[2])) visitarJs(resolver(pagina, alvo), pagina);
    }
  }
  for (const m of html.matchAll(/<link\b([^>]*)>/g)) {
    const rel = /\brel="([^"]+)"/.exec(m[1])?.[1] ?? '';
    const href = /\bhref="([^"]+)"/.exec(m[1])?.[1];
    if (href && ehLocal(href) && /modulepreload/.test(rel)) visitarJs(resolver(pagina, href), pagina);
  }
  const jsInicial = jsInline + [...iniciaisJs].reduce((soma, f) => soma + gzip(ler(f, pagina)), 0);

  const fontes = {};
  let recursos = 0;
  const lerCss = (css, origem) => {
    for (const url of urlsDoCss(css)) {
      if (!ehLocal(url)) continue;
      const relativo = resolver(origem, url);
      const dados = ler(relativo, origem);
      if (FONTES.test(relativo) && !(relativo in fontes)) {
        fontes[relativo] = gzip(dados);
        recursos += fontes[relativo];
      }
    }
  };
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) lerCss(m[1], pagina);
  for (const m of html.matchAll(/<link\b([^>]*)>/g)) {
    const rel = /\brel="([^"]+)"/.exec(m[1])?.[1] ?? '';
    const href = /\bhref="([^"]+)"/.exec(m[1])?.[1];
    if (!href || !ehLocal(href) || !/stylesheet|preload|icon/.test(rel)) continue;
    const relativo = resolver(pagina, href);
    const dados = ler(relativo, pagina);
    if (/stylesheet/.test(rel)) {
      recursos += gzip(dados);
      lerCss(dados.toString('utf8'), relativo);
    } else if (FONTES.test(relativo) && !(relativo in fontes)) {
      fontes[relativo] = gzip(dados);
      recursos += fontes[relativo];
    }
  }
  for (const m of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)) {
    if (ehLocal(m[1])) ler(resolver(pagina, m[1]), pagina);
  }
  const primeiraTela = gzip(Buffer.from(html)) + recursos;

  const pasta3d = join(dist, '_astro');
  const { nucleo, porCapitulo } = repartirJsDoPacote(pasta3d, iniciaisJs, capitulos, gzip);
  return { primeiraTela, jsInicial, pacote3d: nucleo, capitulos: porCapitulo, fontes };
}

const dependencias = (codigo) => [
  ...importacoesEstaticas(codigo),
  ...[...codigo.matchAll(/\bimport\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)].map((m) => m[1]),
];

/**
 * Reparte o JS não inicial de `_astro` entre o núcleo 3D e os capítulos. O grafo vem dos imports estáticos e
 * dinâmicos de cada chunk. Núcleo = o que se alcança a partir do JS inicial sem entrar num capítulo, mais o que
 * 2 ou mais capítulos importam, mais o que ninguém importa. Capítulo = o chunk de entrada dele (`<módulo>.<hash>.js`)
 * mais os chunks que só ele alcança. Devolve bytes gzip.
 */
function repartirJsDoPacote(pasta3d, iniciaisJs, capitulos, gzipar) {
  const nomes = existsSync(pasta3d) ? readdirSync(pasta3d).filter((n) => n.endsWith('.js')) : [];
  const arestas = new Map();
  for (const nome of nomes) {
    const origem = `_astro/${nome}`;
    const alvos = dependencias(readFileSync(join(pasta3d, nome), 'utf8')).map((a) => resolver(origem, a));
    arestas.set(origem, alvos.filter((a) => a.startsWith('_astro/')));
  }
  const entradas = new Map();
  for (const { id, modulo } of capitulos) {
    const casa = nomes.find((n) => new RegExp(`^${modulo}\\.[\\w-]+\\.js$`).test(n));
    if (!casa) throw new Error(`capítulo "${id}" sem chunk de entrada em _astro (módulo ${modulo})`);
    entradas.set(id, `_astro/${casa}`);
  }
  const ehEntrada = new Set(entradas.values());
  const alcancar = (raizes, parar) => {
    const vistos = new Set();
    const pilha = [...raizes];
    while (pilha.length > 0) {
      const atual = pilha.pop();
      if (vistos.has(atual) || !arestas.has(atual)) continue;
      vistos.add(atual);
      for (const alvo of arestas.get(atual)) if (!parar.has(alvo)) pilha.push(alvo);
    }
    return vistos;
  };
  const doNucleo = alcancar([...iniciaisJs], ehEntrada);
  const donos = new Map();
  for (const [id, entrada] of entradas) {
    const outras = new Set([...ehEntrada].filter((e) => e !== entrada));
    for (const chunk of alcancar([entrada], outras)) {
      if (doNucleo.has(chunk) || iniciaisJs.has(chunk)) continue;
      donos.set(chunk, [...(donos.get(chunk) ?? []), id]);
    }
  }
  const porCapitulo = Object.fromEntries([...entradas.keys()].map((id) => [id, 0]));
  let nucleo = 0;
  for (const nome of nomes) {
    const chunk = `_astro/${nome}`;
    if (iniciaisJs.has(chunk)) continue;
    const bytes = gzipar(readFileSync(join(pasta3d, nome)));
    const dono = donos.get(chunk);
    if (dono?.length === 1 && !doNucleo.has(chunk)) porCapitulo[dono[0]] += bytes;
    else nucleo += bytes;
  }
  return { nucleo, porCapitulo };
}

/** Lê de `src/tres/capitulos/registro.ts` o id e o módulo de cada capítulo carregado por `import()` dinâmico. */
export function capitulosDoRegistro(raiz) {
  const fonte = readFileSync(join(raiz, 'src', 'tres', 'capitulos', 'registro.ts'), 'utf8');
  const itens = [...fonte.matchAll(/^\s*(\w+):\s*async\s*\(\)\s*=>\s*\(await import\('\.\/([\w-]+)'\)\)/gm)];
  return itens.map((m) => ({ id: m[1], modulo: m[2] }));
}

/** Mede as homes PT e EN; cada medida vale a maior das duas. */
export function medirHomes(dist, capitulos = []) {
  const paginas = {};
  for (const pagina of HOMES) paginas[pagina] = medir(dist, pagina, capitulos);
  const todas = Object.values(paginas);
  const maior = (chave) => Math.max(...todas.map((m) => m[chave]));
  const fontes = Object.assign({}, ...todas.map((m) => m.fontes));
  return {
    primeiraTela: maior('primeiraTela'),
    jsInicial: maior('jsInicial'),
    pacote3d: maior('pacote3d'),
    capitulos: Object.fromEntries(capitulos.map(({ id }) => [id, Math.max(...todas.map((m) => m.capitulos[id] ?? 0))])),
    paginas,
    fontes,
  };
}

function tetosDoAmbiente() {
  const bruto = process.env.ORCAMENTO_TETOS;
  if (!bruto) return TETOS;
  return { ...TETOS, ...JSON.parse(bruto) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const projeto = fileURLToPath(new URL('..', import.meta.url));
  const raiz = join(projeto, 'dist');
  const tetos = tetosDoAmbiente();
  let medidas;
  try {
    medidas = medirHomes(raiz, capitulosDoRegistro(projeto));
  } catch (erro) {
    console.error(`orçamento: ${erro.message}`);
    process.exit(1);
  }
  console.log('orçamento (bytes gzip; vale a maior entre PT e EN)');
  for (const [pagina, m] of Object.entries(medidas.paginas)) {
    console.log(`  ${pagina.padEnd(16)} primeiraTela ${String(m.primeiraTela).padStart(7)}  jsInicial ${String(m.jsInicial).padStart(6)}  pacote3d ${String(m.pacote3d).padStart(7)}`);
  }
  console.log('  fontes:');
  for (const [arquivo, bytes] of Object.entries(medidas.fontes)) console.log(`    ${arquivo.padEnd(44)} ${String(bytes).padStart(7)}`);
  for (const chave of Object.keys(TETOS)) {
    const rotulo = chave === 'pacote3d' ? 'pacote3d (núcleo)' : chave;
    console.log(`  ${rotulo.padEnd(18)} ${String(medidas[chave]).padStart(8)} / ${String(tetos[chave]).padStart(8)}`);
  }
  const tetoDoCapitulo = tetos.capitulo ?? TETO_DO_CAPITULO;
  for (const [id, bytes] of Object.entries(medidas.capitulos)) {
    console.log(`  capítulo ${id.padEnd(9)} ${String(bytes).padStart(8)} / ${String(tetoDoCapitulo).padStart(8)}`);
  }
  const estouros = avaliarOrcamento(medidas, tetos);
  if (estouros.length > 0) {
    console.error(`orçamento estourado:\n  ${estouros.join('\n  ')}`);
    process.exit(1);
  }
  console.log('orçamento ok');
}
