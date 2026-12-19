import { describe, expect, it } from 'vitest';
import { conteudo as en } from '../../conteudo/en';
import { conteudo as pt } from '../../conteudo/pt';
import { LIGACOES, NOS } from '../../dados/constelacao';
import { FIRJAN, formaAbertura, formaFirjan, formaHarness, formaTrajetoria, gradeFirjan, ladoDaCelula } from './formas';

const GERADORES = { formaAbertura, formaHarness, formaFirjan, formaTrajetoria };

describe.each(Object.entries(GERADORES))('%s', (_nome, gerar) => {
  it.each([1, 137, 4000])('devolve 3n valores finitos (n = %i)', (n) => {
    const forma = gerar(n, 7);
    expect(forma).toBeInstanceOf(Float32Array);
    expect(forma.length).toBe(3 * n);
    expect(forma.every((valor) => Number.isFinite(valor))).toBe(true);
  });

  it('é determinístico pela semente', () => {
    expect(gerar(900, 42)).toEqual(gerar(900, 42));
    expect(gerar(900, 42)).not.toEqual(gerar(900, 43));
  });
});

describe('grade da Firjan', () => {
  it.each([
    [FIRJAN.colunas, FIRJAN.espaco],
    [FIRJAN.colunasNoCelular, FIRJAN.espacoNoCelular],
  ])('tem 137 células distintas (%i colunas)', (colunas, espaco) => {
    const grade = gradeFirjan(colunas, espaco);
    expect(grade).toHaveLength(137);
    expect(new Set(grade.map(([x, y]) => `${x.toFixed(3)}|${y.toFixed(3)}`)).size).toBe(137);
  });

  it('cada partícula cai dentro de uma célula e todas as 137 recebem partículas', () => {
    const n = 137 * 6;
    const forma = formaFirjan(n, 3);
    const grade = gradeFirjan(FIRJAN.colunas, FIRJAN.espaco);
    const metade = ladoDaCelula(FIRJAN.espaco) / 2 + 1e-4;
    const usadas = new Set<number>();
    const fora: number[] = [];
    for (let k = 0; k < n; k++) {
      const x = forma[k * 3] ?? Number.NaN;
      const y = forma[k * 3 + 1] ?? Number.NaN;
      const celula = grade.findIndex(([cx, cy]) => Math.abs(x - cx) <= metade && Math.abs(y - cy) <= metade);
      if (celula < 0) fora.push(k);
      else usadas.add(celula);
    }
    expect(fora).toEqual([]);
    expect(usadas.size).toBe(137);
  });
});

describe('dados da constelação', () => {
  const orfas = (nos: readonly { id: string }[], ligacoes: ReadonlyArray<readonly [string, string]>) => {
    const ids = new Set(nos.map((no) => no.id));
    return ligacoes.filter(([a, b]) => !ids.has(a) || !ids.has(b));
  };

  it('o filtro acusa uma ligação plantada para nó inexistente', () => {
    expect(orfas([{ id: 'a' }], [['a', 'x'], ['a', 'a']])).toEqual([['a', 'x']]);
  });

  it('toda ligação aponta para nós existentes', () => {
    expect(LIGACOES.length).toBeGreaterThan(30);
    expect(orfas(NOS, LIGACOES)).toEqual([]);
  });

  it('ids únicos e ligações sem repetição', () => {
    expect(new Set(NOS.map((no) => no.id)).size).toBe(NOS.length);
    const chaves = LIGACOES.map(([a, b]) => [a, b].sort().join('|'));
    expect(new Set(chaves).size).toBe(LIGACOES.length);
  });

  it('os rótulos grandes são os 3 projetos', () => {
    expect(NOS.filter((no) => no.porte >= 2).map((no) => no.rotulo)).toEqual(['Bit', 'Firjan', 'harness-claude']);
  });

  it('os anos são os marcos da trajetória do site, em pt e en', () => {
    const anos = NOS.filter((no) => no.tipo === 'ano').map((no) => no.rotulo);
    expect(pt.trajetoria.marcos.map((marco) => marco.ano)).toEqual(anos);
    expect(en.trajetoria.marcos.map((marco) => marco.ano)).toEqual(anos);
  });

  it('anos entre 2015 e o ano corrente, a partir de 2015', () => {
    const anos = NOS.filter((no) => no.tipo === 'ano').map((no) => Number(no.rotulo));
    expect(anos.length).toBeGreaterThan(3);
    expect(Math.min(...anos)).toBe(2015);
    for (const ano of anos) {
      expect(Number.isInteger(ano)).toBe(true);
      expect(ano).toBeGreaterThanOrEqual(2015);
      expect(ano).toBeLessThanOrEqual(new Date().getFullYear());
    }
  });
});
