import { describe, expect, it } from 'vitest';
import { forcaDoClarao, pesosDeVisao } from './clarao';
import { pesosDasSecoes } from './rolagem';

const TOTAL = 8;
const visao = (posicao: number, corte = 6) => pesosDeVisao(posicao, TOTAL, corte, new Array<number>(TOTAL).fill(0));

describe('pesosDeVisao: o mergulho corta para a sala sob o clarão', () => {
  it('a 6,3 (clarão começando) a visão é toda do mergulho: centrada no Rio, sala invisível', () => {
    expect(visao(6.3)[6]).toBe(1);
    expect(visao(6.3)[7]).toBe(0);
    expect(visao(6.016)[6]).toBe(1);
  });

  it('a 6,5 a troca se divide sob o clarão pleno', () => {
    expect(visao(6.5)[6]).toBeCloseTo(0.5, 6);
    expect(visao(6.5)[7]).toBeCloseTo(0.5, 6);
    expect(forcaDoClarao(6.5, 6)).toBe(1);
  });

  it('a 6,7 a visão é toda da sala', () => {
    expect(visao(6.7)[6]).toBe(0);
    expect(visao(6.7)[7]).toBe(1);
  });

  it('toda posição com as duas cenas à vista tem clarão de 0,85 ou mais', () => {
    for (let posicao = 6; posicao <= 7; posicao += 0.001) {
      const [mergulho = 0, sala = 0] = visao(posicao).slice(6);
      if (mergulho > 0 && sala > 0) expect(forcaDoClarao(posicao, 6), posicao.toFixed(3)).toBeGreaterThanOrEqual(0.85 - 1e-9);
      expect(mergulho + sala, posicao.toFixed(3)).toBeCloseTo(1, 9);
    }
  });

  it('os outros pares seguem lineares, e o corte segue o índice do mergulho dado', () => {
    expect(visao(2.3)).toEqual(pesosDasSecoes(2.3, TOTAL));
    expect(visao(5.4)).toEqual(pesosDasSecoes(5.4, TOTAL));
    expect(visao(3.3, 3)[3]).toBe(1);
    expect(visao(6.3, 3)).toEqual(pesosDasSecoes(6.3, TOTAL));
    expect(visao(6.3, -1)).toEqual(pesosDasSecoes(6.3, TOTAL));
    expect(visao(7.3, 7)).toEqual(pesosDasSecoes(7.3, TOTAL));
  });

  it('grava na própria saída e a devolve (sem alocar por quadro)', () => {
    const saida = new Array<number>(TOTAL).fill(9);
    expect(pesosDeVisao(6.3, TOTAL, 6, saida)).toBe(saida);
    expect(saida).toEqual([0, 0, 0, 0, 0, 0, 1, 0]);
  });
});

describe('forcaDoClarao: o clarão cobre a troca do mergulho (6) para a sala (7)', () => {
  it('fora da troca não há clarão', () => {
    expect(forcaDoClarao(5, 6)).toBe(0);
    expect(forcaDoClarao(6, 6)).toBe(0);
    expect(forcaDoClarao(6.2, 6)).toBe(0);
    expect(forcaDoClarao(6.8, 6)).toBe(0);
    expect(forcaDoClarao(7, 6)).toBe(0);
    expect(forcaDoClarao(8, 6)).toBe(0);
  });

  it('no meio da troca, onde a sala assume o quadro, o clarão é pleno', () => {
    expect(forcaDoClarao(6.5, 6)).toBe(1);
  });

  it('sobe e desce com a mesma forma (0,3 a 0,5 e 0,5 a 0,7)', () => {
    expect(forcaDoClarao(6.4, 6)).toBeCloseTo(forcaDoClarao(6.6, 6), 6);
    expect(forcaDoClarao(6.4, 6)).toBeGreaterThan(0.3);
    expect(forcaDoClarao(6.4, 6)).toBeLessThan(0.7);
    expect(forcaDoClarao(6.45, 6)).toBeGreaterThan(forcaDoClarao(6.4, 6));
  });

  it('segue o índice do mergulho na página e ignora posição inválida', () => {
    expect(forcaDoClarao(4.5, 4)).toBe(1);
    expect(forcaDoClarao(6.5, 4)).toBe(0);
    expect(forcaDoClarao(Number.NaN, 6)).toBe(0);
    expect(forcaDoClarao(6.5, -1)).toBe(0);
  });
});
