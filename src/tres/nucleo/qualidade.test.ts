import { describe, expect, it } from 'vitest';
import { ajustarPorQuadros, escolherNivel } from './qualidade';
import type { SinaisDoAparelho } from './tipos';

const bom: SinaisDoAparelho = {
  webgl: true,
  reduzirMovimento: false,
  economizarDados: false,
  memoriaGb: 8,
  nucleos: 8,
  larguraCss: 1440,
};

describe('escolherNivel', () => {
  it('devolve estatico sem WebGL', () => {
    expect(escolherNivel({ ...bom, webgl: false })).toBe('estatico');
  });
  it('devolve estatico com reduzirMovimento', () => {
    expect(escolherNivel({ ...bom, reduzirMovimento: true })).toBe('estatico');
  });
  it('devolve estatico com economizarDados', () => {
    expect(escolherNivel({ ...bom, economizarDados: true })).toBe('estatico');
  });
  it('devolve medio com memoria de 2 GB ou menos', () => {
    expect(escolherNivel({ ...bom, memoriaGb: 2 })).toBe('medio');
    expect(escolherNivel({ ...bom, memoriaGb: 0.5 })).toBe('medio');
  });
  it('devolve medio com 2 nucleos ou menos', () => {
    expect(escolherNivel({ ...bom, nucleos: 2 })).toBe('medio');
    expect(escolherNivel({ ...bom, nucleos: 1 })).toBe('medio');
  });
  it('4 nucleos (iPhone) seguem em alto', () => {
    expect(escolherNivel({ ...bom, nucleos: 4 })).toBe('alto');
  });
  it('devolve alto no resto, inclusive com sinais desconhecidos', () => {
    expect(escolherNivel(bom)).toBe('alto');
    expect(escolherNivel({ ...bom, memoriaGb: 4, nucleos: 6 })).toBe('alto');
    expect(escolherNivel({ ...bom, memoriaGb: null, nucleos: null })).toBe('alto');
  });
});

describe('ajustarPorQuadros', () => {
  const amostras = (n: number, mediana: number) => Array.from({ length: n }, () => mediana);

  it('rebaixa alto para medio com 90 amostras de mediana 25', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 25))).toBe('medio');
  });
  it('rebaixa medio para estatico', () => {
    expect(ajustarPorQuadros('medio', amostras(90, 25))).toBe('estatico');
  });
  it('não muda com menos de 90 amostras', () => {
    expect(ajustarPorQuadros('alto', amostras(89, 10))).toBe('alto');
  });
  it('não muda quando a mediana é saudável', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 58))).toBe('alto');
  });
  it('30 fps estáveis não rebaixam', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 30))).toBe('alto');
    expect(ajustarPorQuadros('alto', amostras(90, 28))).toBe('alto');
  });
  it('25 fps rebaixam', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 25))).toBe('medio');
  });
  it('usa a mediana: poucos picos de queda não rebaixam', () => {
    const lista = amostras(90, 60);
    for (let i = 0; i < 10; i++) lista[i] = 5;
    expect(ajustarPorQuadros('alto', lista)).toBe('alto');
  });
  it('estatico não muda', () => {
    expect(ajustarPorQuadros('estatico', amostras(90, 5))).toBe('estatico');
  });
});
