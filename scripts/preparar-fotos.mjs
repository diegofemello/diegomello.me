import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/**
 * Reencoda uma foto do celular para publicação: aplica a orientação do EXIF, limita a 1200 px de
 * largura (sem ampliar) e grava WebP sem nenhum metadado (EXIF, GPS, XMP, ICC).
 * @param {string} entrada
 * @param {string} saida
 */
export async function prepararFoto(entrada, saida) {
  await sharp(entrada)
    .rotate()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(saida);
}

async function principal(argumentos) {
  if (argumentos.length === 0 || argumentos.length % 2 !== 0) {
    console.error('uso: node scripts/preparar-fotos.mjs <entrada> <saida.webp> [<entrada> <saida.webp> ...]');
    process.exit(1);
  }
  for (let i = 0; i < argumentos.length; i += 2) {
    await prepararFoto(argumentos[i], argumentos[i + 1]);
    console.log(`preparar-fotos: ${argumentos[i + 1]}`);
  }
}

const modulo = import.meta.main ?? (process.argv[1] ? fileURLToPath(import.meta.url) === process.argv[1] : false);
if (modulo) await principal(process.argv.slice(2));
