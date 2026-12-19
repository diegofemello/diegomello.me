import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { conteudo as en } from './en';
import { FICHAS } from './ids';
import { conteudo as pt } from './pt';

const LIMITE_BYTES = 90 * 1024;
const publico = (src: string) => join(process.cwd(), 'public', src.replace(/^\//, ''));

describe.each(FICHAS)('fotos da ficha %s', (id) => {
  const fichaPt = pt.sala.fichas[id];
  const fichaEn = en.sala.fichas[id];

  it('tem ao menos uma foto em cada idioma', () => {
    expect(Array.isArray(fichaPt.fotos)).toBe(true);
    expect(Array.isArray(fichaEn.fotos)).toBe(true);
    expect(fichaPt.fotos.length).toBeGreaterThanOrEqual(1);
  });

  it('pt e en têm o mesmo número de fotos, com o mesmo src e alt não vazio', () => {
    expect(fichaEn.fotos.length).toBe(fichaPt.fotos.length);
    fichaPt.fotos.forEach((foto, indice) => {
      expect(fichaEn.fotos[indice]?.src).toBe(foto.src);
      expect(foto.alt.trim()).not.toBe('');
      expect(fichaEn.fotos[indice]?.alt.trim()).not.toBe('');
    });
  });

  it('todo src existe em public/fotos, pesa até 90 KB, sem metadados e tem as dimensões declaradas (4:5 no carrossel)', async () => {
    for (const foto of fichaPt.fotos) {
      expect(foto.src.startsWith('/fotos/')).toBe(true);
      const arquivo = publico(foto.src);
      expect(existsSync(arquivo)).toBe(true);
      expect(statSync(arquivo).size).toBeLessThanOrEqual(LIMITE_BYTES);
      const meta = await sharp(arquivo).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.icc).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
      expect(meta.width).toBeLessThanOrEqual(800);
      expect(Math.abs((meta.width ?? 0) - foto.largura)).toBeLessThanOrEqual(1);
      expect(Math.abs((meta.height ?? 0) - foto.altura)).toBeLessThanOrEqual(1);
      expect(foto.largura).toBeGreaterThan(0);
      expect(foto.altura).toBeGreaterThan(0);
      if (fichaPt.fotos.length > 1) {
        expect(Math.abs(foto.largura * 5 - foto.altura * 4)).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe('textos do carrossel', () => {
  it('existem em pt e en e diferem entre si', () => {
    const chaves = ['rotulo', 'foto', 'anterior', 'proxima', 'irPara', 'contador', 'quantidade'] as const;
    for (const chave of chaves) {
      expect(pt.sala.carrossel[chave].trim()).not.toBe('');
      expect(en.sala.carrossel[chave].trim()).not.toBe('');
      expect(en.sala.carrossel[chave]).not.toBe(pt.sala.carrossel[chave]);
    }
  });
});
