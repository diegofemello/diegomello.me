import { describe, expect, it } from 'vitest';
import {
  acumularPermanencia,
  desistiu,
  permaneceuOBastante,
  podeTentar,
  posicaoDeMontagem,
  registrarFalha,
  suavizar,
  type EstadoDeMontagem,
} from './montagem';
import { estagioDaRolagem, pesosDasSecoes, type GeometriaDaPagina } from './rolagem';

describe('política de tentativas de montagem', () => {
  it('sem falhas registradas, pode tentar', () => {
    expect(podeTentar(undefined, 0)).toBe(true);
    expect(desistiu(undefined)).toBe(false);
  });
  it('depois de uma falha, espera antes de tentar de novo', () => {
    const estado = registrarFalha(undefined, 1000);
    expect(estado.falhas).toBe(1);
    expect(podeTentar(estado, 1000)).toBe(false);
    expect(podeTentar(estado, estado.proximaEm)).toBe(true);
  });
  it('a espera cresce a cada falha', () => {
    const primeira = registrarFalha(undefined, 0);
    const segunda = registrarFalha(primeira, 0);
    expect(segunda.proximaEm).toBeGreaterThan(primeira.proximaEm);
  });
  it('desiste na terceira falha e nunca mais tenta', () => {
    let estado: EstadoDeMontagem | undefined;
    for (let i = 0; i < 2; i++) estado = registrarFalha(estado, 0);
    expect(desistiu(estado)).toBe(false);
    estado = registrarFalha(estado, 0);
    expect(estado.falhas).toBe(3);
    expect(desistiu(estado)).toBe(true);
    expect(podeTentar(estado, 10_000_000)).toBe(false);
  });
});

describe('permanência do alvo para montar', () => {
  it('uma passagem de poucos quadros não basta', () => {
    let permanencia = 0;
    for (let i = 0; i < 5; i++) permanencia = acumularPermanencia(permanencia, 0.01, 1 / 60);
    expect(permaneceuOBastante(permanencia)).toBe(false);
  });
  it('~0,15 s com peso do alvo acima de zero monta', () => {
    let permanencia = 0;
    for (let i = 0; i < 10; i++) permanencia = acumularPermanencia(permanencia, 0.01, 1 / 60);
    expect(permaneceuOBastante(permanencia)).toBe(true);
  });
  it('peso do alvo zero zera a permanência', () => {
    expect(acumularPermanencia(0.1, 0, 1 / 60)).toBe(0);
  });
});

describe('suavizar e posicaoDeMontagem', () => {
  it('suavizar aproxima do alvo sem ultrapassar', () => {
    const um = suavizar(0, 1, 1 / 60);
    expect(um).toBeGreaterThan(0);
    expect(um).toBeLessThan(1);
    expect(suavizar(1, 1, 1 / 60)).toBe(1);
  });
  it('sem âncora, monta pela posição do alvo; com âncora, pelo destino', () => {
    expect(posicaoDeMontagem(2.4, null)).toBe(2.4);
    expect(posicaoDeMontagem(2.4, 7)).toBe(7);
  });
});

const TOTAL = 8;
const JANELA = 900;
const ALTURAS = [900, 1000, 1000, 1000, 1000, 1000, 1000, 1000];
function pagina(): GeometriaDaPagina {
  const topos: number[] = [];
  let acumulado = 0;
  for (const altura of ALTURAS) {
    topos.push(acumulado);
    acumulado += altura;
  }
  return { topos, alturas: ALTURAS, alturaDocumento: acumulado + 600 };
}

interface Resultado {
  montadoEm: Map<number, number>;
  suaveAcima: Map<number, number>;
}

function simular(rolagemEm: (t: number) => number, duracao: number, destino: number | null): Resultado {
  const g = pagina();
  const dt = 1 / 60;
  const permanencia = new Array<number>(TOTAL).fill(0);
  const montadoEm = new Map<number, number>();
  const suaveAcima = new Map<number, number>();
  let posicao = 0;
  for (let t = 0; t < duracao; t += dt) {
    const estagio = estagioDaRolagem(g, rolagemEm(t), JANELA);
    posicao = suavizar(posicao, estagio.posicao, dt);
    const pesosAlvo = pesosDasSecoes(posicaoDeMontagem(estagio.posicao, destino), TOTAL);
    const pesosSuaves = pesosDasSecoes(posicao, TOTAL);
    for (let k = 0; k < TOTAL; k++) {
      permanencia[k] = acumularPermanencia(permanencia[k] ?? 0, pesosAlvo[k] ?? 0, dt);
      if (permaneceuOBastante(permanencia[k] ?? 0) && !montadoEm.has(k)) montadoEm.set(k, t);
      if ((pesosSuaves[k] ?? 0) > 0.1 && !suaveAcima.has(k)) suaveAcima.set(k, t);
    }
  }
  return { montadoEm, suaveAcima };
}

describe('montagem em rolagem normal e em âncora', () => {
  it('rolagem normal (600 px/s): o capítulo seguinte monta antes de o peso suavizado dele passar de 0,1', () => {
    const { montadoEm, suaveAcima } = simular((t) => 600 * t, 6, null);
    for (const k of [1, 2, 3]) {
      expect(montadoEm.has(k)).toBe(true);
      expect(montadoEm.get(k) ?? 99).toBeLessThan(suaveAcima.get(k) ?? 0);
    }
  });

  it('âncora (salto animado até o fim): só o capítulo do destino monta', () => {
    const g = pagina();
    const maximo = g.alturaDocumento - JANELA;
    const destino = estagioDaRolagem(g, maximo, JANELA).posicao;
    const animada = (t: number) => {
      const x = Math.min(t / 1.2, 1);
      return maximo * (3 * x * x - 2 * x * x * x);
    };
    const { montadoEm } = simular(animada, 3, destino);
    expect([...montadoEm.keys()].filter((k) => k !== 0)).toEqual([7]);
  });

  it('a mesma âncora, sem destino declarado, monta os capítulos atravessados (o defeito que o destino evita)', () => {
    const g = pagina();
    const maximo = g.alturaDocumento - JANELA;
    const animada = (t: number) => {
      const x = Math.min(t / 6, 1);
      return maximo * x;
    };
    const { montadoEm } = simular(animada, 7, null);
    expect(montadoEm.size).toBeGreaterThan(3);
  });
});
