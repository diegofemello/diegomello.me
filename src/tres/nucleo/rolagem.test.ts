import { describe, expect, it } from 'vitest';
import { pesosDasSecoes, posicaoDaRolagem } from './rolagem';

describe('pesosDasSecoes', () => {
  it('reparte o peso entre as duas seções vizinhas', () => {
    const pesos = pesosDasSecoes(1.25, 9);
    expect(pesos).toHaveLength(9);
    expect(pesos[0]).toBeCloseTo(0);
    expect(pesos[1]).toBeCloseTo(0.75);
    expect(pesos[2]).toBeCloseTo(0.25);
    expect(pesos[3]).toBeCloseTo(0);
    expect(pesos.slice(3).every((p) => p === 0)).toBe(true);
  });
  it('em posição inteira, uma seção tem peso 1', () => {
    expect(pesosDasSecoes(4, 9)[4]).toBe(1);
  });
  it('prende as pontas sem NaN', () => {
    for (const posicao of [-3, 20]) {
      const pesos = pesosDasSecoes(posicao, 9);
      expect(pesos).toHaveLength(9);
      expect(pesos.every((p) => Number.isFinite(p))).toBe(true);
    }
    expect(pesosDasSecoes(-3, 9)[0]).toBe(1);
    expect(pesosDasSecoes(20, 9)[8]).toBe(1);
  });
});

describe('posicaoDaRolagem', () => {
  const topos = [0, 800, 1900, 2600, 4000];

  it('no topo de cada seção devolve o índice dela', () => {
    topos.forEach((topo, indice) => {
      expect(posicaoDaRolagem(topos, topo, 800)).toBeCloseTo(indice);
    });
  });
  it('é contínua entre duas seções', () => {
    expect(posicaoDaRolagem(topos, 1350, 800)).toBeCloseTo(1.5);
  });
  it('prende antes da primeira e depois da última', () => {
    expect(posicaoDaRolagem(topos, -50, 800)).toBe(0);
    expect(posicaoDaRolagem(topos, 99999, 800)).toBe(4);
  });
  it('lista vazia ou de um item devolve 0', () => {
    expect(posicaoDaRolagem([], 100, 800)).toBe(0);
    expect(posicaoDaRolagem([300], 100, 800)).toBe(0);
  });
});
