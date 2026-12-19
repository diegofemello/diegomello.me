import { describe, expect, it } from 'vitest';
import { indiceAnterior, indiceDoDeslize, indiceProximo, preencher } from './carrossel';

describe('regra do índice do carrossel', () => {
  it('anterior recua e para na primeira foto', () => {
    expect(indiceAnterior(2)).toBe(1);
    expect(indiceAnterior(1)).toBe(0);
    expect(indiceAnterior(0)).toBe(0);
  });

  it('próxima avança e para na última foto, sem dar a volta', () => {
    expect(indiceProximo(0, 3)).toBe(1);
    expect(indiceProximo(1, 3)).toBe(2);
    expect(indiceProximo(2, 3)).toBe(2);
    expect(indiceProximo(0, 1)).toBe(0);
  });

  it('o deslize vira o índice da foto mais perto, dentro dos limites', () => {
    expect(indiceDoDeslize(0, 400, 2)).toBe(0);
    expect(indiceDoDeslize(190, 400, 2)).toBe(0);
    expect(indiceDoDeslize(210, 400, 2)).toBe(1);
    expect(indiceDoDeslize(400, 400, 2)).toBe(1);
    expect(indiceDoDeslize(9999, 400, 2)).toBe(1);
    expect(indiceDoDeslize(-30, 400, 2)).toBe(0);
    expect(indiceDoDeslize(100, 0, 2)).toBe(0);
  });

  it('preenche os marcadores do modelo de texto', () => {
    expect(preencher('foto {atual} de {total}', { atual: 1, total: 2 })).toBe('foto 1 de 2');
    expect(preencher('{n} fotos', { n: 3 })).toBe('3 fotos');
  });
});
