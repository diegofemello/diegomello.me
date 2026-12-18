import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { temMetadados } from './check-marca.mjs';
import { prepararFoto } from './preparar-fotos.mjs';

const pasta = mkdtempSync(join(tmpdir(), 'preparar-fotos-'));
afterAll(() => rmSync(pasta, { recursive: true, force: true }));

const MARCA_GPS = 'DATUM-FICTICIO';

async function jpegDoCelular(nome, largura, altura, orientacao) {
  const caminho = join(pasta, nome);
  await sharp({ create: { width: largura, height: altura, channels: 3, background: '#7a5a3c' } })
    .withExif({
      IFD0: { Make: 'Celular Ficticio', Model: 'Modelo X' },
      IFD3: { GPSLatitudeRef: 'S', GPSLongitudeRef: 'W', GPSMapDatum: MARCA_GPS },
    })
    .withMetadata({ orientation: orientacao })
    .jpeg()
    .toFile(caminho);
  return caminho;
}

describe('prepararFoto', () => {
  it('gera WebP com no máximo 1200 px de largura e sem EXIF nem GPS', async () => {
    const entrada = await jpegDoCelular('grande.jpg', 2400, 1600, 1);
    const original = readFileSync(entrada);
    expect(temMetadados(original, 'jpeg')).toBe(true);
    expect(original.toString('latin1')).toContain(MARCA_GPS);

    const saida = join(pasta, 'grande.webp');
    await prepararFoto(entrada, saida);

    const buffer = readFileSync(saida);
    const meta = await sharp(buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBeLessThanOrEqual(1200);
    expect(temMetadados(buffer, 'webp')).toBe(false);
    expect(buffer.toString('latin1')).not.toContain(MARCA_GPS);
  });

  it('aplica a orientação do EXIF antes de apagá-lo e não amplia foto pequena', async () => {
    const entrada = await jpegDoCelular('deitada.jpg', 900, 600, 6);
    expect((await sharp(entrada).metadata()).orientation).toBe(6);

    const saida = join(pasta, 'deitada.webp');
    await prepararFoto(entrada, saida);

    const meta = await sharp(readFileSync(saida)).metadata();
    expect(meta.width).toBe(600);
    expect(meta.height).toBe(900);
  });
});
