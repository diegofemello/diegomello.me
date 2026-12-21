import { describe, expect, it } from 'vitest';
import { type Elo, soParaLeitor } from './oculto';

const elo = (parentElement: Elo | null, clientWidth: number, clientHeight: number): Elo => ({ parentElement, clientWidth, clientHeight });

describe('texto só para leitor de tela', () => {
  const raiz = elo(elo(null, 1, 1), 560, 260);

  it('acusa o texto dentro de uma caixa recortada a 1 px, direto ou por um ancestral', () => {
    const recortada = elo(raiz, 1, 1);
    expect(soParaLeitor(recortada, raiz)).toBe(true);
    expect(soParaLeitor(elo(elo(recortada, 700, 40), 0, 0), raiz)).toBe(true);
  });

  it('não acusa texto visível: bloco com tamanho e trecho em linha, que mede 0 por 0', () => {
    expect(soParaLeitor(elo(raiz, 300, 24), raiz)).toBe(false);
    expect(soParaLeitor(elo(elo(raiz, 300, 24), 0, 0), raiz)).toBe(false);
    expect(soParaLeitor(null, raiz)).toBe(false);
  });

  it('para na raiz: o que está acima do bloco medido não conta', () => {
    expect(soParaLeitor(raiz, raiz)).toBe(false);
  });
});
