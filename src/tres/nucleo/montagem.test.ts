import { describe, expect, it } from 'vitest';
import {
  acumularPermanencia,
  desistiu,
  devePreparar,
  permaneceuOBastante,
  pesosDeMontagem,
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

function simular(
  rolagemEm: (t: number) => number,
  duracao: number,
  destino: number | null,
  registrada: (k: number) => boolean = () => true,
): Resultado {
  const g = pagina();
  const dt = 1 / 60;
  const permanencia = new Array<number>(TOTAL).fill(0);
  const montadoEm = new Map<number, number>();
  const suaveAcima = new Map<number, number>();
  const saida = new Array<number>(TOTAL).fill(0);
  let posicao = 0;
  for (let t = 0; t < duracao; t += dt) {
    const estagio = estagioDaRolagem(g, rolagemEm(t), JANELA);
    posicao = suavizar(posicao, estagio.posicao, dt);
    const pesosAlvo = pesosDeMontagem(pesosDasSecoes(posicaoDeMontagem(estagio.posicao, destino), TOTAL), registrada, saida);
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

  it('âncora até o fim, com a última seção sem cena: monta só a registrada logo antes dela (a doadora da rolagem)', () => {
    const g = pagina();
    const maximo = g.alturaDocumento - JANELA;
    const destino = estagioDaRolagem(g, maximo, JANELA).posicao;
    const animada = (t: number) => {
      const x = Math.min(t / 1.2, 1);
      return maximo * (3 * x * x - 2 * x * x * x);
    };
    const { montadoEm } = simular(animada, 3, destino, (k) => k !== 7);
    expect([...montadoEm.keys()].filter((k) => k !== 0)).toEqual([6]);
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

describe('pesosDeMontagem: a seção sem cena monta a registrada mais próxima antes dela', () => {
  const semCena =
    (...sem: number[]) =>
    (k: number) =>
      !sem.includes(k);

  it('alvo na última seção, sem cena: o peso vai para a registrada logo antes', () => {
    const saida = new Array<number>(TOTAL).fill(0);
    pesosDeMontagem(pesosDasSecoes(7, TOTAL), semCena(7), saida);
    expect(saida).toEqual([0, 0, 0, 0, 0, 0, 1, 0]);
  });

  it('pula as seções sem cena até a registrada', () => {
    const saida = new Array<number>(TOTAL).fill(0);
    pesosDeMontagem(pesosDasSecoes(7, TOTAL), semCena(4, 6, 7), saida);
    expect(saida).toEqual([0, 0, 0, 0, 0, 1, 0, 0]);
  });

  it('entre duas seções sem cena, a doadora fica com o maior peso, nunca acima de 1', () => {
    const saida = new Array<number>(TOTAL).fill(0);
    pesosDeMontagem(pesosDasSecoes(6.25, TOTAL), semCena(6, 7), saida);
    expect(saida[5]).toBeCloseTo(0.75);
    expect(saida[6]).toBe(0);
    expect(saida[7]).toBe(0);
  });

  it('a seção com cena monta pelo próprio peso; sem nenhuma registrada antes, o peso se perde', () => {
    const saida = new Array<number>(TOTAL).fill(0);
    pesosDeMontagem(pesosDasSecoes(2.5, TOTAL), semCena(0, 1), saida);
    expect(saida).toEqual([0, 0, 0.5, 0.5, 0, 0, 0, 0]);
    pesosDeMontagem(pesosDasSecoes(0.5, TOTAL), semCena(0, 1), saida);
    expect(saida).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('grava na própria saída e a devolve (sem alocar por quadro)', () => {
    const saida = new Array<number>(TOTAL).fill(9);
    expect(pesosDeMontagem(pesosDasSecoes(3, TOTAL), () => true, saida)).toBe(saida);
    expect(saida).toEqual([0, 0, 0, 1, 0, 0, 0, 0]);
  });
});

describe('devePreparar: baixa o pesado a um capítulo de distância', () => {
  const montagem = (posicao: number, registrada: (k: number) => boolean = () => true) =>
    pesosDeMontagem(pesosDasSecoes(posicao, TOTAL), registrada, new Array<number>(TOTAL).fill(0));

  it('lendo a seção dois capítulos antes, ainda não prepara', () => {
    expect(devePreparar(6, pesosDasSecoes(4, TOTAL), montagem(4))).toBe(false);
  });

  it('saindo dos números para o capítulo anterior (4,3 e 4,6), ainda não prepara: os números não pagam o mergulho', () => {
    expect(devePreparar(6, pesosDasSecoes(4.3, TOTAL), montagem(4.3))).toBe(false);
    expect(devePreparar(6, pesosDasSecoes(4.6, TOTAL), montagem(4.6))).toBe(false);
  });

  it('chegando ao capítulo anterior (4,99) e lendo ele (5), prepara', () => {
    expect(devePreparar(6, pesosDasSecoes(4.99, TOTAL), montagem(4.99))).toBe(true);
    expect(devePreparar(6, pesosDasSecoes(5, TOTAL), montagem(5))).toBe(true);
  });

  it('o salto até a seção sem cena logo depois prepara a doadora', () => {
    const semSala = (k: number) => k !== 7;
    expect(devePreparar(6, pesosDasSecoes(7, TOTAL), montagem(7, semSala))).toBe(true);
  });

  it('com antecedência 2 (a sala), prepara dois capítulos antes: chegando à trajetória (4,99), lendo ela (5) e no mergulho (6)', () => {
    for (const posicao of [4.99, 5, 5.5, 6, 6.3]) expect(devePreparar(7, pesosDasSecoes(posicao, TOTAL), montagem(posicao), 2), String(posicao)).toBe(true);
  });

  it('com antecedência 2, lendo os números (4) ou saindo deles (4,6), ainda não prepara a sala', () => {
    for (const posicao of [3, 4, 4.6]) expect(devePreparar(7, pesosDasSecoes(posicao, TOTAL), montagem(posicao), 2), String(posicao)).toBe(false);
  });
});
