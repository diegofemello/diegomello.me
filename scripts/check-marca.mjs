import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXTENSOES_TEXTO = new Set(['.html', '.js', '.mjs', '.json', '.txt', '.xml', '.svg']);
const EXTENSOES_IMAGEM = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp', '.png': 'png', '.avif': 'avif' };

const TELEFONE =
  /(?<![\w.,/-])(?:\+?55[\s-]?)?(?:\(\d{2}\)|\d{2})[\s-]?9?\d{4}[\s-]?\d{4}(?![\w.,/-])/;

/**
 * Normaliza para comparação: minúsculas, sem acento (NFD).
 * @param {string} texto
 */
function normalizar(texto) {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/**
 * Procura termos proibidos e telefones brasileiros.
 * @param {string[]} termos
 * @param {{caminho: string, conteudo: string}[]} arquivos
 * @returns {{caminho: string, tipo: 'termo' | 'telefone', termo: string, indice: number}[]}
 */
export function verificarMarca(termos, arquivos) {
  const normalizados = termos.map(normalizar).filter((t) => t.length > 0);
  const achados = [];
  for (const arquivo of arquivos) {
    const texto = normalizar(arquivo.conteudo);
    normalizados.forEach((termo, indice) => {
      if (texto.includes(termo)) {
        achados.push({ caminho: arquivo.caminho, tipo: 'termo', termo, indice });
      }
    });
    const telefone = TELEFONE.exec(texto);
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
    if (marcador === 0xed) return true;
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
 * Detecta EXIF, XMP, IPTC, comentário textual ou perfil ICC embutidos.
 * @param {Buffer} buffer
 * @param {'jpeg' | 'webp' | 'png' | 'avif'} tipo
 */
export function temMetadados(buffer, tipo) {
  if (tipo === 'jpeg') return temMetadadosJpeg(buffer);
  if (tipo === 'png') return temMetadadosPng(buffer);
  if (tipo === 'webp') return temMetadadosWebp(buffer);
  return temMetadadosAvif(buffer);
}

function carregarTermos(env) {
  const origem = env.MARCA_TERMOS ?? '';
  const local = env.MARCA_TERMOS_LOCAL ?? '.marca-termos.local';
  const texto = origem.trim() ? origem : existsSync(local) ? readFileSync(local, 'utf8') : '';
  return texto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0);
}

function listar(pasta) {
  if (!existsSync(pasta)) return [];
  const arquivos = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) arquivos.push(...listar(caminho));
    else arquivos.push(caminho);
  }
  return arquivos;
}

function principal() {
  const termos = carregarTermos(process.env);
  if (termos.length === 0) {
    console.error('check-marca: lista de termos vazia (defina MARCA_TERMOS ou crie .marca-termos.local)');
    process.exit(1);
  }
  const raiz = process.cwd();
  const arquivos = [...listar(join(raiz, 'dist')), ...listar(join(raiz, 'public'))];
  const textos = [];
  const problemas = [];
  for (const arquivo of arquivos) {
    const ext = extname(arquivo).toLowerCase();
    const rel = relative(raiz, arquivo);
    if (EXTENSOES_TEXTO.has(ext)) {
      textos.push({ caminho: rel, conteudo: readFileSync(arquivo, 'utf8') });
    } else if (ext in EXTENSOES_IMAGEM) {
      if (temMetadados(readFileSync(arquivo), EXTENSOES_IMAGEM[ext])) {
        problemas.push(`${rel}: imagem com metadados (EXIF/XMP/ICC)`);
      }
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
  console.log(`check-marca: ${arquivos.length} arquivos varridos, nenhuma violação`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal();
}
