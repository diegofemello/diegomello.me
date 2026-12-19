import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { criarVeu } from '../nucleo/veu';
import { FRACAO_NO_MEDIO, Nebulosa, VAGAS_DE_FORMA } from './nebulosa';

const criar = () =>
  new Nebulosa({
    cena: new THREE.Scene(),
    celular: false,
    nivel: 'alto',
    renderer: { getPixelRatio: () => 1 },
    veu: criarVeu(),
  });
const forma = (n: number, valor: (k: number) => number) => {
  const a = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) a[k * 3] = valor(k);
  return a;
};
const lido = (nebulosa: Nebulosa, nome: string) => {
  const atributo = nebulosa.geometria.getAttribute(nome);
  if (!(atributo instanceof THREE.BufferAttribute)) throw new Error(`sem ${nome}`);
  return Array.from(atributo.array);
};

describe('Nebulosa.registrarForma', () => {
  it('recusa posições ou cores com tamanho diferente de 3·total', () => {
    const nebulosa = criar();
    expect(() => nebulosa.registrarForma('bit', new Float32Array(3))).toThrow(/precisa de/);
    expect(() => nebulosa.registrarForma('bit', forma(nebulosa.total, () => 0), new Float32Array(6))).toThrow(/precisa de/);
    expect(nebulosa.formas).toEqual([]);
  });

  it(`dá uma vaga por capítulo, até ${VAGAS_DE_FORMA}; a seguinte lança`, () => {
    const nebulosa = criar();
    const f = forma(nebulosa.total, () => 1);
    nebulosa.registrarForma('bit', f);
    nebulosa.registrarForma('numeros', f);
    nebulosa.registrarForma('mergulho', f);
    expect(() => nebulosa.registrarForma('sala', f)).toThrow(/sem vaga/);
    expect(nebulosa.formas).toEqual(['bit', 'numeros', 'mergulho']);
  });

  it('registrar de novo o mesmo capítulo troca a forma na mesma vaga', () => {
    const nebulosa = criar();
    nebulosa.registrarForma('bit', forma(nebulosa.total, () => 1));
    nebulosa.registrarForma('bit', forma(nebulosa.total, () => 2));
    expect(nebulosa.formas).toEqual(['bit']);
    const xs = lido(nebulosa, 'aExtra0').filter((_, i) => i % 3 === 0);
    expect(xs.every((x) => x === 2)).toBe(true);
  });

  it('espalha pelos índices uma forma gerada em ordem: os 60% do medio têm as duas metades', () => {
    const nebulosa = criar();
    const n = nebulosa.total;
    nebulosa.registrarForma('bit', forma(n, (k) => (k < n / 2 ? 0 : 1)));
    const xs = lido(nebulosa, 'aExtra0');
    const corte = Math.round(n * FRACAO_NO_MEDIO);
    let segunda = 0;
    for (let k = 0; k < corte; k++) if (xs[k * 3] === 1) segunda++;
    expect(segunda / corte).toBeGreaterThan(0.4);
    expect(segunda / corte).toBeLessThan(0.6);
  });

  it('as cores seguem as posições na mesma ordem', () => {
    const nebulosa = criar();
    const n = nebulosa.total;
    nebulosa.registrarForma('bit', forma(n, (k) => k), forma(n, (k) => k + 0.5));
    const xs = lido(nebulosa, 'aExtra0');
    const rs = lido(nebulosa, 'aCorExtra0');
    for (let k = 0; k < n; k += 97) expect(rs[k * 3]).toBe((xs[k * 3] ?? Number.NaN) + 0.5);
  });
});
