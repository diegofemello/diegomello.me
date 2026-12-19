import { describe, expect, it } from 'vitest';
import { forcaDoClarao } from './clarao';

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
