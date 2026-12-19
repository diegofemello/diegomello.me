import { describe, expect, it } from 'vitest';
import { estagioDaRolagem, pesosDasSecoes, suavizarDegrau, type GeometriaDaPagina } from './rolagem';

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

describe('suavizarDegrau', () => {
  it('vai de 0 a 1 entre as bordas, sem passar delas', () => {
    expect(suavizarDegrau(0.82, 0.99, 0.5)).toBe(0);
    expect(suavizarDegrau(0.82, 0.99, 1)).toBe(1);
    expect(suavizarDegrau(0, 1, 0.5)).toBeCloseTo(0.5);
  });
});

const JANELAS = [
  { nome: '390x844', janela: 844, alturas: [780, 1900, 1500, 1700, 1800, 2000, 1100, 1300, 700] },
  { nome: '1440x900', janela: 900, alturas: [836, 1100, 900, 950, 1000, 1200, 900, 1100, 500] },
  { nome: '1080x1920', janela: 1920, alturas: [1856, 1000, 850, 900, 950, 1100, 1856, 700, 400] },
];

function geometria(alturas: number[]): GeometriaDaPagina {
  const topos: number[] = [];
  let acumulado = 0;
  for (const altura of alturas) {
    topos.push(acumulado);
    acumulado += altura;
  }
  return { topos: topos.slice(0, 8), alturas: alturas.slice(0, 8), alturaDocumento: acumulado };
}

describe.each(JANELAS)('estagioDaRolagem em $nome', ({ janela, alturas }) => {
  const g = geometria(alturas);
  const maximo = g.alturaDocumento - janela;
  const rolagemParaReferencia = (referencia: number) => referencia - janela / 2;

  it('com a rolagem no máximo, a última seção 3D tem peso 1', () => {
    const estagio = estagioDaRolagem(g, maximo, janela);
    const pesos = pesosDasSecoes(estagio.posicao, 8);
    expect(estagio.indice).toBe(7);
    expect(pesos[7]).toBeCloseTo(1);
  });

  it('perto do fim a sala já está cheia, sem pular', () => {
    const ultimo = estagioDaRolagem(g, maximo, janela).posicao;
    const antes = estagioDaRolagem(g, maximo - 40, janela).posicao;
    expect(ultimo - antes).toBeLessThan(0.2);
  });

  it('no meio da leitura de uma seção, o peso dela é 1', () => {
    for (let i = 1; i < 7; i++) {
      const topo = g.topos[i] ?? 0;
      const altura = g.alturas[i] ?? 0;
      const estagio = estagioDaRolagem(g, rolagemParaReferencia(topo + 0.3 * altura), janela);
      expect(estagio.indice).toBe(i);
      expect(pesosDasSecoes(estagio.posicao, 8)[i]).toBeCloseTo(1);
    }
  });

  it('a fração da câmera vai de 0 a 1 enquanto a seção está cheia', () => {
    const i = 2;
    const topo = g.topos[i] ?? 0;
    const altura = g.alturas[i] ?? 0;
    const passos = Array.from({ length: 21 }, (_, n) => {
      const referencia = topo + (0.62 * altura * n) / 20;
      return estagioDaRolagem(g, rolagemParaReferencia(referencia), janela);
    });
    expect(passos[0]?.fracao ?? 1).toBeLessThan(0.02);
    expect(passos[20]?.fracao ?? 0).toBeCloseTo(1);
    for (let n = 1; n < passos.length; n++) {
      expect(passos[n]?.fracao ?? 0).toBeGreaterThanOrEqual(passos[n - 1]?.fracao ?? 0);
      expect(passos[n]?.posicao ?? 0).toBeCloseTo(i);
    }
  });

  it('depois do patamar a posição transiciona até a próxima seção, sem salto', () => {
    const topo = g.topos[3] ?? 0;
    const altura = g.alturas[3] ?? 0;
    const quase = estagioDaRolagem(g, rolagemParaReferencia(topo + 0.999 * altura), janela).posicao;
    const proxima = estagioDaRolagem(g, rolagemParaReferencia(topo + altura + 1), janela).posicao;
    expect(quase).toBeGreaterThan(3.99);
    expect(proxima).toBeCloseTo(4, 1);
    const meio = estagioDaRolagem(g, rolagemParaReferencia(topo + 0.81 * altura), janela).posicao;
    expect(meio).toBeGreaterThan(3.2);
    expect(meio).toBeLessThan(3.8);
  });

  it('devolve a fração bruta da seção sob a referência em `dentro`', () => {
    const topo = g.topos[2] ?? 0;
    const altura = g.alturas[2] ?? 0;
    const estagio = estagioDaRolagem(g, rolagemParaReferencia(topo + 0.3 * altura), janela);
    expect(estagio.dentro).toBeCloseTo(0.3, 2);
  });

  it('a abertura segura o patamar até 42% e as demais até 62%', () => {
    const abertura = estagioDaRolagem(g, rolagemParaReferencia(0.4 * (g.alturas[0] ?? 0)), janela);
    expect(abertura.posicao).toBe(0);
    const bit = estagioDaRolagem(g, rolagemParaReferencia((g.topos[1] ?? 0) + 0.6 * (g.alturas[1] ?? 0)), janela);
    expect(bit.posicao).toBe(1);
  });
});
