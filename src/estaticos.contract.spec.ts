import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { CAPITULOS_3D, CASOS } from './conteudo/ids';

const publico = join(process.cwd(), 'public');
const TETO_DESKTOP = 120 * 1024;
const TETO_CELULAR = 60 * 1024;
const TETO_PREVIA = 200 * 1024;

describe('imagens do nível estático: uma por capítulo com cena e por tamanho', () => {
  for (const id of CAPITULOS_3D) {
    for (const [tamanho, teto] of [['desktop', TETO_DESKTOP], ['celular', TETO_CELULAR]] as const) {
      it(`${id}-${tamanho}.webp existe, cabe em ${teto / 1024} KB e não carrega metadados`, async () => {
        const arquivo = join(publico, 'estaticos', `${id}-${tamanho}.webp`);
        expect(existsSync(arquivo)).toBe(true);
        expect(statSync(arquivo).size).toBeLessThanOrEqual(teto);
        const meta = await sharp(readFileSync(arquivo)).metadata();
        expect(meta.format).toBe('webp');
        expect(meta.exif).toBeUndefined();
        expect(meta.icc).toBeUndefined();
        expect(meta.xmp).toBeUndefined();
      });
    }
  }
});

describe('prévias (og:image) 1200x630: home e os 4 casos, em PT e EN', () => {
  for (const pagina of ['home', ...CASOS]) {
    for (const idioma of ['pt', 'en']) {
      it(`og/${pagina}-${idioma}.jpg existe, tem 1200x630 e no máximo 200 KB`, async () => {
        const arquivo = join(publico, 'og', `${pagina}-${idioma}.jpg`);
        expect(existsSync(arquivo)).toBe(true);
        expect(statSync(arquivo).size).toBeLessThanOrEqual(TETO_PREVIA);
        const meta = await sharp(readFileSync(arquivo)).metadata();
        expect([meta.width, meta.height]).toEqual([1200, 630]);
        expect(meta.exif).toBeUndefined();
      });
    }
  }

  it('a prévia provisória única (og.png) saiu', () => {
    expect(existsSync(join(publico, 'og.png'))).toBe(false);
  });
});
