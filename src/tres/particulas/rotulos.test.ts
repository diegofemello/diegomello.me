import { describe, expect, it } from 'vitest';
import { decidirRotulo, FOLGA_DA_JANELA, FOLGA_DO_TEXTO } from './rotulos';

const JANELA = { largura: 1440, altura: 900 };
const decidir = (esquerda: number, topo: number, texto: { left: number; top: number; right: number; bottom: number }[] = []) =>
  decidirRotulo(esquerda, topo, 80, 14, 0.72, texto, JANELA);

describe('decisão do rótulo', () => {
  it('livre e inteiro na janela: aparece com a opacidade pedida', () => {
    expect(decidir(600, 400)).toBe('0.72');
  });

  it('opacidade ~0 esconde', () => {
    expect(decidirRotulo(600, 400, 80, 14, 0.005, [], JANELA)).toBe('0');
  });

  it('sobre o texto ou a menos da folga dele (inclusive a borda de um item de lista) some', () => {
    const linha = { left: 650, top: 420, right: 1200, bottom: 421 };
    expect(decidir(600, 420 - 14 - FOLGA_DO_TEXTO + 1, [linha])).toBe('0');
    expect(decidir(600, 420 - 14 - FOLGA_DO_TEXTO - 1, [linha])).toBe('0.72');
    expect(decidir(650, 410, [{ left: 600, top: 400, right: 900, bottom: 430 }])).toBe('0');
  });

  it('só aparece inteiro e longe da beira da janela', () => {
    expect(decidir(FOLGA_DA_JANELA - 1, 400)).toBe('0');
    expect(decidir(JANELA.largura - 80 - FOLGA_DA_JANELA + 1, 400)).toBe('0');
    expect(decidir(600, JANELA.altura - 14 - FOLGA_DA_JANELA + 1)).toBe('0');
    expect(decidir(600, FOLGA_DA_JANELA)).toBe('0.72');
  });
});
