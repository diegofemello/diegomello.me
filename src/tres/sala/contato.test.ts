import { describe, expect, it } from 'vitest';
import { borrarContato, criarMapaDeContato, marcarContato, sombraDeContato } from './contato';

const CHAO = 0.15;
const celula = (mapa: ReturnType<typeof criarMapaDeContato>, x: number, z: number) =>
  Math.floor((z / mapa.lado + 0.5) * mapa.resolucao) * mapa.resolucao + Math.floor((x / mapa.lado + 0.5) * mapa.resolucao);

describe('sombra de contato da sala', () => {
  it('pesa 1 em quem encosta no chão, menos em quem está acima e nada além do alcance', () => {
    const mapa = criarMapaDeContato(8, 64);
    marcarContato(mapa, [-2, CHAO, -2, 0, CHAO + 0.25, 0, 2, CHAO + 0.6, 2], CHAO, 0.5);
    expect(mapa.valores[celula(mapa, -2, -2)]).toBe(1);
    expect(mapa.valores[celula(mapa, 0, 0)]).toBeCloseTo(0.25, 5);
    expect(mapa.valores[celula(mapa, 2, 2)]).toBe(0);
  });

  it('guarda o maior peso da célula: repetir o ponto não escurece, e ponto fora do chão é ignorado', () => {
    const mapa = criarMapaDeContato(8, 64);
    marcarContato(mapa, [1, CHAO, 1, 1, CHAO, 1, 1, CHAO + 0.4, 1, 9, CHAO, 0, 0, CHAO, -9], CHAO, 0.5);
    expect(mapa.valores[celula(mapa, 1, 1)]).toBe(1);
    expect(mapa.valores.reduce((soma, v) => soma + v, 0)).toBe(1);
  });

  it('borra igual para os quatro lados e conserva o total longe da borda', () => {
    const mapa = criarMapaDeContato(8, 64);
    marcarContato(mapa, [0.01, CHAO, 0.01], CHAO, 0.5);
    const borrado = borrarContato(mapa, 3);
    const centro = celula(mapa, 0.01, 0.01);
    expect(borrado[centro + 4]).toBeCloseTo(borrado[centro - 4] ?? -1, 6);
    expect(borrado[centro + 4 * 64]).toBeCloseTo(borrado[centro + 4] ?? -1, 6);
    expect(borrado.reduce((soma, v) => soma + v, 0)).toBeCloseTo(1, 4);
    expect(mapa.valores[centro]).toBe(1);
  });

  it('a sombra é mais forte embaixo do objeto que ao lado dele e respeita o teto', () => {
    const mapa = criarMapaDeContato(8, 128);
    const pe: number[] = [];
    for (let x = -0.5; x <= 0.5; x += 0.03) for (let z = -0.5; z <= 0.5; z += 0.03) pe.push(x, CHAO, z);
    marcarContato(mapa, pe, CHAO, 0.5);
    const sombra = sombraDeContato(mapa, 0.6);
    const embaixo = sombra[celula(mapa, 0, 0)] ?? 0;
    const beira = sombra[celula(mapa, 0.62, 0)] ?? 0;
    expect(embaixo).toBeCloseTo(0.6, 5);
    expect(beira).toBeGreaterThan(0.02);
    expect(beira).toBeLessThan(embaixo);
    expect(sombra[celula(mapa, 3, 3)]).toBe(0);
  });
});
