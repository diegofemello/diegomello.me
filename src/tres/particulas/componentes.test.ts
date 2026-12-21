import { describe, expect, it } from 'vitest';
import { desenhosDoNivel, type NivelDoAtomic, pontoDoComponente } from './componentes';

const NIVEIS: readonly NivelDoAtomic[] = [0, 1, 2];
const contorno = (nivel: NivelDoAtomic, desenho: number, n = 400) =>
  Array.from({ length: n }, (_, k) => pontoDoComponente(nivel, desenho, k / (n - 1)));

describe('desenhos dos componentes da grade da Firjan', () => {
  it('todo desenho cabe na célula e ocupa pelo menos metade dela em algum eixo', () => {
    for (const nivel of NIVEIS) {
      expect(desenhosDoNivel(nivel)).toBeGreaterThanOrEqual(8);
      for (let d = 0; d < desenhosDoNivel(nivel); d++) {
        const pontos = contorno(nivel, d);
        const xs = pontos.map(([x]) => x);
        const ys = pontos.map(([, y]) => y);
        const nome = `nível ${nivel}, desenho ${d}`;
        expect(Math.max(...xs.map(Math.abs), ...ys.map(Math.abs)), nome).toBeLessThanOrEqual(0.5001);
        expect(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), nome).toBeGreaterThan(0.5);
      }
    }
  });

  it('os desenhos de um nível são diferentes entre si', () => {
    for (const nivel of NIVEIS) {
      const chaves = Array.from({ length: desenhosDoNivel(nivel) }, (_, d) =>
        contorno(nivel, d, 24)
          .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
          .join(' '),
      );
      expect(new Set(chaves).size).toBe(desenhosDoNivel(nivel));
    }
  });

  it('t uniforme dá traço de densidade uniforme: na caixa de seleção, o passo entre pontos vizinhos do mesmo traço é igual', () => {
    const pontos = contorno(0, 2, 200).slice(0, 60);
    const passos = pontos.slice(1).map(([x, y], k) => Math.hypot(x - (pontos[k]?.[0] ?? 0), y - (pontos[k]?.[1] ?? 0)));
    expect(Math.max(...passos) / Math.min(...passos)).toBeLessThan(1.5);
  });

  it('desenho fora da faixa dá a volta na lista, e t fora de 0 a 1 fica nas pontas', () => {
    expect(pontoDoComponente(1, desenhosDoNivel(1) + 2, 0.3)).toEqual(pontoDoComponente(1, 2, 0.3));
    expect(pontoDoComponente(2, 0, -1)).toEqual(pontoDoComponente(2, 0, 0));
    expect(pontoDoComponente(2, 0, 7)).toEqual(pontoDoComponente(2, 0, 1));
  });
});
