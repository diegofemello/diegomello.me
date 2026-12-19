import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const BINARIOS = new Set([
  '.woff', '.woff2', '.ttf', '.otf', '.eot', '.glb', '.ktx2', '.wasm', '.mp3', '.mp4', '.webm',
  '.ogg', '.zip', '.gz', '.br', '.bin', '.hdr', '.exr', '.basis',
]);
const IMAGENS = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp', '.png': 'png', '.avif': 'avif' };
const IMAGENS_SEM_VERIFICACAO = new Set(['.gif', '.ico', '.bmp', '.tif', '.tiff', '.heic', '.heif', '.jxl']);
const EXCLUIDOS = new Set([
  'scripts/check-marca.test.mjs',
  'scripts/check-marca.varredura.test.mjs',
  '.marca-termos.local',
]);
const PASTAS_IGNORADAS = new Set(['node_modules', '.git', '.astro']);

const SEP = '[\\s.\\-\u2013\u2014]';
const TELEFONE = new RegExp(
  `(?<!\\w|(?<!\\p{L})\\.)(?:\\+?\\s?55${SEP}?)?0?\\(?\\d{2}\\)?${SEP}?(?:9${SEP}?)?\\d{4}${SEP}?\\d{4}(?![\\w]|[.,]\\d)`,
  'u',
);
const INVISIVEIS = /[\u00AD\u200B-\u200D\u2060\uFEFF]/g;
const CORROMPIDO =
  /\uFFFD|[\u00C3\u00C2][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/;

const MARCAS_ENTIDADE = {
  acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327', ring: '\u030A',
};
const ENTIDADES = {
  nbsp: '\u00A0', shy: '\u00AD', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  zwnj: '\u200C', zwj: '\u200D', ensp: ' ', emsp: ' ', thinsp: ' ',
};

function codigo(n) {
  try {
    return String.fromCodePoint(n);
  } catch {
    return '';
  }
}

function entidade(inteira, nome) {
  if (nome in ENTIDADES) return ENTIDADES[nome];
  const acento = /^([a-z])(acute|grave|circ|tilde|uml|cedil|ring)$/i.exec(nome);
  if (acento) return acento[1] + MARCAS_ENTIDADE[acento[2].toLowerCase()];
  return inteira;
}

/**
 * Segunda visão do texto: sem tags, com entidades HTML e escapes de JS decodificados.
 * @param {string} texto
 */
function decodificar(texto) {
  return texto
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => codigo(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => codigo(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, entidade)
    .replace(/\\u\{([0-9a-f]+)\}/gi, (_, h) => codigo(parseInt(h, 16)))
    .replace(/\\u([0-9a-f]{4})/gi, (_, h) => codigo(parseInt(h, 16)))
    .replace(/\\x([0-9a-f]{2})/gi, (_, h) => codigo(parseInt(h, 16)));
}

/**
 * Minúsculas, sem acento (NFD) e sem caracteres invisíveis.
 * @param {string} texto
 */
function normalizar(texto) {
  return texto
    .replace(INVISIVEIS, '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const colapsar = (texto) => texto.replace(/\s+/g, ' ');
const semEspaco = (texto) => texto.replace(/\s+/g, '');

/**
 * Procura termos proibidos (também partidos por tags, espaços, entidades ou escapes) e telefones brasileiros.
 * @param {string[]} termos
 * @param {{caminho: string, conteudo: string}[]} arquivos
 * @returns {{caminho: string, tipo: 'termo' | 'telefone', termo: string, indice: number}[]}
 */
export function verificarMarca(termos, arquivos) {
  const lista = termos.map((termo, indice) => {
    const base = colapsar(normalizar(termo)).trim();
    return { indice, base, junto: semEspaco(base) };
  });
  const achados = [];
  for (const arquivo of arquivos) {
    const cru = normalizar(arquivo.conteudo);
    const dec = normalizar(decodificar(arquivo.conteudo));
    const vistas = [colapsar(cru), colapsar(dec)];
    const juntas = [semEspaco(cru), semEspaco(dec)];
    for (const { indice, base, junto } of lista) {
      if (junto.length === 0) continue;
      const achou = vistas.some((v) => v.includes(base)) || juntas.some((v) => v.includes(junto));
      if (achou) achados.push({ caminho: arquivo.caminho, tipo: 'termo', termo: base, indice });
    }
    const telefone = TELEFONE.exec(cru) ?? TELEFONE.exec(vistas[1]);
    if (telefone) {
      achados.push({ caminho: arquivo.caminho, tipo: 'telefone', termo: telefone[0], indice: -1 });
    }
  }
  return achados;
}

function temMetadadosJpeg(buffer) {
  let pos = 2;
  while (pos + 4 <= buffer.length) {
    if (buffer[pos] !== 0xff) return false;
    const marcador = buffer[pos + 1];
    if (marcador === 0xda || marcador === 0xd9) return false;
    const tamanho = buffer.readUInt16BE(pos + 2);
    const corpo = buffer.subarray(pos + 4, pos + 2 + tamanho).toString('latin1');
    if (marcador === 0xe1 && (corpo.startsWith('Exif') || corpo.startsWith('http://ns.adobe.com/xap'))) return true;
    if (marcador === 0xe2 && corpo.startsWith('ICC_PROFILE')) return true;
    if (marcador === 0xed || marcador === 0xfe) return true;
    pos += 2 + tamanho;
  }
  return false;
}

function temMetadadosPng(buffer) {
  const alvo = new Set(['eXIf', 'iCCP', 'tEXt', 'zTXt', 'iTXt']);
  let pos = 8;
  while (pos + 8 <= buffer.length) {
    const tamanho = buffer.readUInt32BE(pos);
    const tipo = buffer.toString('latin1', pos + 4, pos + 8);
    if (alvo.has(tipo)) return true;
    if (tipo === 'IEND') return false;
    pos += 12 + tamanho;
  }
  return false;
}

function temMetadadosWebp(buffer) {
  const alvo = new Set(['EXIF', 'XMP ', 'ICCP']);
  let pos = 12;
  while (pos + 8 <= buffer.length) {
    const tipo = buffer.toString('latin1', pos, pos + 4);
    if (alvo.has(tipo)) return true;
    const tamanho = buffer.readUInt32LE(pos + 4);
    pos += 8 + tamanho + (tamanho % 2);
  }
  return false;
}

function temMetadadosAvif(buffer) {
  const texto = buffer.toString('latin1');
  return texto.includes('Exif') || texto.includes('http://ns.adobe.com/xap') || texto.includes('mime');
}

/**
 * Detecta EXIF, XMP, IPTC, comentário ou perfil ICC embutidos.
 * @param {Buffer} buffer
 * @param {'jpeg' | 'webp' | 'png' | 'avif'} tipo
 */
export function temMetadados(buffer, tipo) {
  if (tipo === 'jpeg') return temMetadadosJpeg(buffer);
  if (tipo === 'png') return temMetadadosPng(buffer);
  if (tipo === 'webp') return temMetadadosWebp(buffer);
  return temMetadadosAvif(buffer);
}

/**
 * Texto real de um PDF (todas as páginas) mais os metadados do documento (Info e XMP).
 * A regra de marca roda só sobre isto, nunca sobre os bytes crus.
 * @param {Buffer} buffer
 * @returns {Promise<{texto: string, opaco: boolean}>}
 */
async function textoDoPdf(buffer) {
  if (/\/Encrypt\b/.test(buffer.toString('latin1'))) return { texto: '', opaco: true };
  let tarefa;
  try {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    tarefa = getDocument({
      data: new Uint8Array(buffer),
      verbosity: 0,
      isEvalSupported: false,
      useSystemFonts: false,
    });
    const documento = await tarefa.promise;
    const partes = [];
    for (let n = 1; n <= documento.numPages; n += 1) {
      const pagina = await documento.getPage(n);
      const conteudo = await pagina.getTextContent();
      partes.push(conteudo.items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join(''));
    }
    const { info, metadata } = await documento.getMetadata();
    for (const valor of Object.values(info ?? {})) {
      if (typeof valor === 'string') partes.push(valor);
    }
    const xmp = metadata?.getRaw?.();
    if (typeof xmp === 'string') partes.push(xmp);
    return { texto: partes.join('\n'), opaco: false };
  } catch {
    return { texto: '', opaco: true };
  } finally {
    await tarefa?.destroy();
  }
}

function carregarTermos(env) {
  const origem = env.MARCA_TERMOS ?? '';
  const local = env.MARCA_TERMOS_LOCAL ?? '.marca-termos.local';
  const texto = origem.trim() ? origem : existsSync(local) ? readFileSync(local, 'utf8') : '';
  return texto
    .replace(/\uFEFF/g, '')
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0);
}

function percorrer(pasta, ignoradas) {
  if (!existsSync(pasta)) return [];
  const arquivos = [];
  for (const nome of readdirSync(pasta)) {
    if (ignoradas.has(nome)) continue;
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) arquivos.push(...percorrer(caminho, ignoradas));
    else arquivos.push(caminho);
  }
  return arquivos;
}

function arquivosPublicaveis(raiz) {
  const git = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: raiz,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const base =
    git.status === 0
      ? git.stdout.split('\0').filter(Boolean).map((rel) => join(raiz, rel))
      : percorrer(raiz, PASTAS_IGNORADAS);
  const todos = new Set([...base, ...percorrer(join(raiz, 'dist'), new Set())]);
  return [...todos].filter((caminho) => {
    const rel = relative(raiz, caminho).split('\\').join('/');
    return !EXCLUIDOS.has(rel) && !rel.startsWith('scripts/fixtures/') && existsSync(caminho) && statSync(caminho).isFile();
  });
}

async function principal() {
  const termos = carregarTermos(process.env);
  if (termos.length === 0) {
    console.error('check-marca: lista de termos vazia (defina MARCA_TERMOS ou crie .marca-termos.local)');
    process.exit(1);
  }
  if (termos.some((termo) => CORROMPIDO.test(termo))) {
    console.error('check-marca: lista corrompida (encoding errado; regrave o segredo lendo o arquivo como UTF-8)');
    process.exit(1);
  }
  const raiz = process.cwd();
  const textos = [];
  const problemas = [];
  let lidos = 0;
  for (const arquivo of arquivosPublicaveis(raiz)) {
    const ext = extname(arquivo).toLowerCase();
    const rel = relative(raiz, arquivo);
    if (BINARIOS.has(ext)) continue;
    if (ext in IMAGENS) {
      lidos += 1;
      if (temMetadados(readFileSync(arquivo), IMAGENS[ext])) {
        problemas.push(`${rel}: imagem com metadados (EXIF/XMP/ICC/comentário)`);
      }
    } else if (IMAGENS_SEM_VERIFICACAO.has(ext)) {
      problemas.push(`${rel}: formato de imagem sem verificação de metadados (converta para JPEG, PNG, WebP ou AVIF)`);
    } else if (ext === '.pdf') {
      lidos += 1;
      const { texto, opaco } = await textoDoPdf(readFileSync(arquivo));
      textos.push({ caminho: rel, conteudo: texto });
      if (opaco) {
        problemas.push(`${rel}: não foi possível extrair o texto do pdf (stream ilegível ou criptografado); revise à mão`);
      }
    } else {
      lidos += 1;
      const conteudo = readFileSync(arquivo, 'utf8');
      textos.push({ caminho: rel, conteudo: ext === '.js' ? conteudo.replaceAll(`/${2 ** 32}`, '/0') : conteudo });
    }
  }
  const ocultar = Boolean(process.env.CI);
  for (const achado of verificarMarca(termos, textos)) {
    if (achado.tipo === 'termo') {
      const nome = ocultar ? `termo #${achado.indice + 1} da lista` : `termo "${achado.termo}"`;
      problemas.push(`${achado.caminho}: ${nome}`);
    } else {
      problemas.push(`${achado.caminho}: possível telefone`);
    }
  }
  if (problemas.length > 0) {
    console.error('check-marca: violações encontradas');
    for (const p of problemas) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`check-marca: ${lidos} arquivos varridos, nenhuma violação`);
}

const modulo = import.meta.main ?? (process.argv[1] ? fileURLToPath(import.meta.url) === process.argv[1] : false);
if (modulo) await principal();
