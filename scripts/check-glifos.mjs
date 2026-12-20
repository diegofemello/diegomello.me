import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Quedas aceitas: caracteres visíveis que as fontes recortadas não cobrem e que caem para a fonte do sistema
 * de propósito. Lista curta e explícita; cada entrada precisa de motivo.
 */
export const QUEDAS_ACEITAS = new Map([
  ['\u2192', 'seta: ausente nas fontes originais (Fontsource latin); já caía para a fonte do sistema antes do recorte'],
  ['\u20BF', 'símbolo do bitcoin: ausente nas fontes originais; já caía para a fonte do sistema antes do recorte'],
]);

/** Textos de `content: "..."` do CSS (inclusive escapes `\2192`), que aparecem na tela como pseudo-elementos. */
export function extrairConteudoCss(css) {
  const textos = [];
  for (const m of css.matchAll(/content\s*:\s*(["'])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    textos.push(
      m[2].replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16))).replace(/\\(.)/g, '$1'),
    );
  }
  return textos.join(' ');
}

const ENTIDADES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0', mdash: '\u2014', ndash: '\u2013',
  hellip: '\u2026', middot: '\u00B7', rarr: '\u2192', larr: '\u2190', lsquo: '\u2018', rsquo: '\u2019',
  ldquo: '\u201C', rdquo: '\u201D', laquo: '\u00AB', raquo: '\u00BB', times: '\u00D7', bull: '\u2022',
  copy: '\u00A9', shy: '\u00AD',
};

function decodificar(texto) {
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (inteiro, nome) => ENTIDADES[nome.toLowerCase()] ?? inteiro);
}

/** Texto visível de uma página: corpo e atributos `alt`/`placeholder`, sem script, style, noscript nem o título da aba. */
export function extrairTextoVisivel(html) {
  const corpo = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const semInvisivel = corpo
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ');
  const atributos = [...semInvisivel.matchAll(/\b(?:alt|placeholder)="([^"]*)"/gi)].map((m) => m[1]);
  const texto = semInvisivel.replace(/<[^>]*>/g, ' ');
  return decodificar([texto, ...atributos].join(' '));
}

/**
 * `textos`: página -> texto visível. `coberturas`: arquivo de fonte -> Set de codepoints.
 * Devolve um achado por caractere que falta em alguma fonte, fora das `aceitas`.
 */
export function verificarGlifos(textos, coberturas, aceitas = new Set(QUEDAS_ACEITAS.keys())) {
  const achados = new Map();
  for (const [pagina, texto] of Object.entries(textos)) {
    for (const caractere of new Set(texto)) {
      if (/\s/u.test(caractere) || aceitas.has(caractere)) continue;
      const codigo = caractere.codePointAt(0);
      const faltam = Object.entries(coberturas)
        .filter(([, cobertura]) => !cobertura.has(codigo))
        .map(([fonte]) => fonte);
      if (faltam.length === 0) continue;
      const atual = achados.get(caractere) ?? { caractere, codigo, fontes: faltam, paginas: [] };
      atual.paginas.push(pagina);
      achados.set(caractere, atual);
    }
  }
  return [...achados.values()];
}

function paginasHtml(pasta) {
  const lista = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) lista.push(...paginasHtml(caminho));
    else if (nome.endsWith('.html')) lista.push(caminho);
  }
  return lista;
}

function arquivosCss(pasta) {
  const lista = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) lista.push(...arquivosCss(caminho));
    else if (nome.endsWith('.css')) lista.push(caminho);
  }
  return lista;
}

export function lerCoberturas(arquivoJson) {
  const bruto = JSON.parse(readFileSync(arquivoJson, 'utf8'));
  return Object.fromEntries(Object.entries(bruto.fontes).map(([fonte, dados]) => [fonte, new Set(dados.codepoints)]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raiz = fileURLToPath(new URL('..', import.meta.url));
  const indice = process.argv.indexOf('--dist');
  const dist = indice >= 0 ? process.argv[indice + 1] : join(raiz, 'dist');
  const arquivoCobertura = join(raiz, 'scripts', 'fontes', 'cobertura.json');
  if (!existsSync(arquivoCobertura)) {
    console.error('check-glifos: scripts/fontes/cobertura.json não existe; rode `node scripts/fontes/recortar.mjs`.');
    process.exit(1);
  }
  const textos = {};
  for (const caminho of paginasHtml(dist)) {
    textos[relative(dist, caminho).split('\\').join('/')] = extrairTextoVisivel(readFileSync(caminho, 'utf8'));
  }
  for (const caminho of arquivosCss(dist)) {
    textos[relative(dist, caminho).split('\\').join('/')] = extrairConteudoCss(readFileSync(caminho, 'utf8'));
  }
  for (const [pagina, texto] of Object.entries(textos)) {
    if (pagina.endsWith('.html')) {
      const inline = [...readFileSync(join(dist, pagina), 'utf8').matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)];
      textos[pagina] = [texto, ...inline.map((m) => extrairConteudoCss(m[1]))].join(' ');
    }
  }
  const achados = verificarGlifos(textos, lerCoberturas(arquivoCobertura));
  const distintos = new Set(Object.values(textos).flatMap((t) => [...t].filter((c) => !/\s/u.test(c)))).size;
  if (achados.length > 0) {
    console.error('check-glifos: caracteres visíveis fora da cobertura das fontes recortadas:');
    for (const a of achados) {
      const codigo = `U+${a.codigo.toString(16).toUpperCase().padStart(4, '0')}`;
      console.error(`  ${codigo} "${a.caractere}" em ${a.paginas.join(', ')} (falta em: ${a.fontes.join(', ')})`);
    }
    console.error(
      'Como corrigir: se o caractere é intencional, inclua-o em FAIXA (ou tire-o de EXCLUIDOS) em scripts/fontes/faixa.mjs e rode `npm run fontes`; ' +
        'depois `npm run build` outra vez. Se foi engano de texto, corrija a página.',
    );
    process.exit(1);
  }
  console.log(`check-glifos: ${Object.keys(textos).length} páginas, ${distintos} caracteres distintos, todos cobertos (${QUEDAS_ACEITAS.size} quedas aceitas).`);
}
