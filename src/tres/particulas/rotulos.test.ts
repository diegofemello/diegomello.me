import { describe, expect, it } from 'vitest';
import { decidirRotulo, FOLGA_DA_DIVISORIA, FOLGA_DA_JANELA, FOLGA_DO_TEXTO, foraDaDivisoria, primeiroLivre } from './rotulos';

describe('pouso da placa', () => {
  const caixa = (left: number, top: number, largura = 100, altura = 40) => ({ left, top, right: left + largura, bottom: top + altura });
  const cubo = caixa(300, 100, 120, 120);
  const aoRedor = [{ caixas: [cubo], folga: FOLGA_DO_TEXTO }];

  it('o preferido livre fica; ocupado, vale o primeiro livre da lista', () => {
    const candidatos = [caixa(310, 150), caixa(310, 60), caixa(310, 20)];
    expect(primeiroLivre(candidatos, aoRedor, 0)).toBe(2);
    expect(primeiroLivre(candidatos, [], 0)).toBe(0);
    expect(primeiroLivre(candidatos, aoRedor, 2)).toBe(2);
  });

  it('encostar a menos da folga conta como ocupado, e sem nenhum livre devolve -1', () => {
    expect(primeiroLivre([caixa(300, 100 - 40 - 6)], aoRedor, 0)).toBe(-1);
    expect(primeiroLivre([caixa(300, 100 - 40 - FOLGA_DO_TEXTO)], aoRedor, 0)).toBe(0);
  });

  it('cada grupo guarda a sua folga', () => {
    const candidato = [caixa(300, 100 - 40 - 6)];
    expect(primeiroLivre(candidato, [{ caixas: [cubo], folga: 2 }], 0)).toBe(0);
    expect(primeiroLivre(candidato, [{ caixas: [cubo], folga: 2 }, { caixas: [cubo], folga: 24 }], 0)).toBe(-1);
  });
});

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

describe('rótulo e linha divisória', () => {
  it('desce para logo abaixo da linha que o riscaria ou encostaria nele', () => {
    for (const divisoria of [496, 500, 508, 518]) expect(foraDaDivisoria(500, 14, divisoria)).toBe(divisoria + FOLGA_DA_DIVISORIA);
  });

  it('fica onde está com a linha longe, acima ou abaixo', () => {
    expect(foraDaDivisoria(500, 14, 480)).toBe(500);
    expect(foraDaDivisoria(500, 14, 540)).toBe(500);
  });
});
