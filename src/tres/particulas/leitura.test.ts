import { describe, expect, it } from 'vitest';
import { posicaoDaLeitura, raioNaTelaDaEsfera } from './leitura';

const JANELA = { largura: 1440, altura: 900 };
const CAIXA = { largura: 270, altura: 42 };

describe('leitura presa ao ponto', () => {
  it('cabe à direita: a caixa nasce depois do traço, na altura do ponto', () => {
    const p = posicaoDaLeitura({ x: 700, y: 450 }, CAIXA, JANELA);
    expect(p?.lado).toBe('direita');
    expect(p?.x).toBeGreaterThan(700);
    expect(p?.y).toBeLessThan(450);
    expect((p?.y ?? 0) + CAIXA.altura).toBeGreaterThan(450);
  });

  it('sem espaço à direita, vai para a esquerda do ponto', () => {
    const p = posicaoDaLeitura({ x: 1300, y: 450 }, CAIXA, JANELA);
    expect(p?.lado).toBe('esquerda');
    expect((p?.x ?? 0) + CAIXA.largura).toBeLessThan(1300);
  });

  it('em janela estreita, cai para baixo do ponto e inteira dentro da janela', () => {
    const estreita = { largura: 390, altura: 844 };
    const p = posicaoDaLeitura({ x: 170, y: 455 }, CAIXA, estreita);
    expect(p?.lado).toBe('abaixo');
    expect(p?.y).toBeGreaterThan(455);
    expect(p?.x).toBeGreaterThanOrEqual(8);
    expect((p?.x ?? 0) + CAIXA.largura).toBeLessThanOrEqual(estreita.largura - 8);
  });

  it('ponto fora da janela não tem leitura', () => {
    expect(posicaoDaLeitura({ x: -20, y: 450 }, CAIXA, JANELA)).toBeNull();
    expect(posicaoDaLeitura({ x: 700, y: 950 }, CAIXA, JANELA)).toBeNull();
  });
});

describe('disco da esfera na tela', () => {
  it('cresce ao chegar perto e, dentro da esfera, cobre a tela inteira', () => {
    const longe = raioNaTelaDaEsfera(260, 40, 1.7);
    const perto = raioNaTelaDaEsfera(60, 40, 1.7);
    expect(longe).toBeGreaterThan(0);
    expect(perto).toBeGreaterThan(longe);
    expect(raioNaTelaDaEsfera(30, 40, 1.7)).toBe(Infinity);
  });

  it('para uma esfera de raio r a distância d, o raio é focal * r / raiz(d² - r²)', () => {
    expect(raioNaTelaDaEsfera(100, 20, 2)).toBeCloseTo((2 * 20) / Math.sqrt(100 * 100 - 20 * 20), 8);
  });
});
