import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { caminhoDoEstatico, dimensoesDoEstatico, ESTATICO_POR_IDIOMA } from './conteudo/estaticos';
import { CAPITULOS_3D, CASOS } from './conteudo/ids';

const publico = join(process.cwd(), 'public');
const TETO_DESKTOP = 120 * 1024;
const TETO_CELULAR = 60 * 1024;
const TETO_PREVIA = 200 * 1024;

describe('imagens do nível estático: uma por capítulo com cena, por tamanho e, com texto no 3D, por idioma', () => {
  for (const id of CAPITULOS_3D) {
    for (const idioma of ['pt', 'en'] as const) {
      for (const [tamanho, teto] of [['desktop', TETO_DESKTOP], ['celular', TETO_CELULAR]] as const) {
        const url = caminhoDoEstatico(id, tamanho, idioma);
        it(`${url} (${idioma}) existe, cabe em ${teto / 1024} KB, não carrega metadados e tem as dimensões declaradas`, async () => {
          const arquivo = join(publico, url);
          expect(existsSync(arquivo)).toBe(true);
          expect(statSync(arquivo).size).toBeLessThanOrEqual(teto);
          const meta = await sharp(readFileSync(arquivo)).metadata();
          expect(meta.format).toBe('webp');
          expect(meta.exif).toBeUndefined();
          expect(meta.icc).toBeUndefined();
          expect(meta.xmp).toBeUndefined();
          expect([meta.width, meta.height]).toEqual([...dimensoesDoEstatico(id, tamanho)]);
        });
      }
    }
  }

  it('só os capítulos com texto no 3D têm arquivo por idioma; os outros têm um único arquivo', () => {
    for (const id of CAPITULOS_3D) {
      const doPt = caminhoDoEstatico(id, 'desktop', 'pt');
      const doEn = caminhoDoEstatico(id, 'desktop', 'en');
      if (ESTATICO_POR_IDIOMA.includes(id)) expect(doPt).not.toBe(doEn);
      else expect(doPt).toBe(doEn);
    }
  });

  it('nenhum arquivo solto sobra em estaticos/: todo webp é o de algum capítulo', () => {
    const esperados = new Set(
      CAPITULOS_3D.flatMap((id) =>
        (['pt', 'en'] as const).flatMap((idioma) => (['desktop', 'celular'] as const).map((t) => caminhoDoEstatico(id, t, idioma).split('/').pop())),
      ),
    );
    const achados = readdirSync(join(publico, 'estaticos')).filter((n) => n.endsWith('.webp'));
    expect(achados.filter((n) => !esperados.has(n))).toEqual([]);
  });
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
