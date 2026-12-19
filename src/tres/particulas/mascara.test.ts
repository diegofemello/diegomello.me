import { describe, expect, it } from 'vitest';
import { paraNdc } from './mascara';

describe('caixa de leitura em NDC', () => {
  it('a janela inteira vira o quadrado -1..1', () => {
    expect(paraNdc({ left: 0, top: 0, right: 1440, bottom: 900 }, 1440, 900)).toEqual([-1, -1, 1, 1]);
  });

  it('o quarto de cima à esquerda: x de -1 a 0 e y de 0 a 1 (y para cima)', () => {
    expect(paraNdc({ left: 0, top: 0, right: 720, bottom: 450 }, 1440, 900)).toEqual([-1, 0, 0, 1]);
  });

  it('uma linha no fim da janela fica perto de y = -1', () => {
    const [, y0, , y1] = paraNdc({ left: 100, top: 880, right: 400, bottom: 900 }, 1440, 900);
    expect(y0).toBeCloseTo(-1);
    expect(y1).toBeCloseTo(-1 + 40 / 900);
  });
});
