import { describe, expect, it } from 'vitest';
import { codepointsDaFaixa, EXCLUIDOS, FEATURES, unicodesDoPyftsubset } from './faixa.mjs';

const pontos = (texto) => [...texto].map((c) => c.codePointAt(0));

describe('faixa das fontes', () => {
  const mantidos = new Set(codepointsDaFaixa());

  it('mantém ASCII, todas as letras acentuadas do Latin-1 e a pontuação tipográfica', () => {
    for (let c = 0x20; c <= 0x7e; c++) expect(mantidos.has(c)).toBe(true);
    for (let c = 0xc0; c <= 0xff; c++) expect(mantidos.has(c)).toBe(true);
    for (const c of pontos('«»¿¡·°±×÷©®§ªº£')) expect(mantidos.has(c)).toBe(true);
    for (const c of pontos('–—‘’“”•…→−₿')) expect(mantidos.has(c)).toBe(true);
  });

  it('tira os símbolos raros do Latin-1 que pesam na fonte variável', () => {
    for (const c of pontos('¢¤¥¦¨¯´¸¬¶¹¼½¾')) {
      expect(EXCLUIDOS).toContain(c);
      expect(mantidos.has(c)).toBe(false);
    }
  });

  it('o argumento do pyftsubset reflete a faixa sem os excluídos', () => {
    const arg = unicodesDoPyftsubset();
    expect(arg).toContain('U+e9');
    expect(arg).not.toContain('U+bd');
    expect(arg.split(',').length).toBe(mantidos.size);
  });

  it('mantém kern, ligaduras e marcas, as features que o recorte anterior já entregava', () => {
    for (const f of ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'rvrn']) {
      expect(FEATURES).toContain(f);
    }
    for (const f of ['frac', 'dnom', 'numr']) expect(FEATURES).not.toContain(f);
  });

  it('não liga tnum nem pnum: o recorte anterior não os trazia e ligá-los alarga os números na tela', () => {
    expect(FEATURES).not.toContain('tnum');
    expect(FEATURES).not.toContain('pnum');
  });
});
