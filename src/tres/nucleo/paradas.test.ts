import { describe, expect, it } from 'vitest';
import { CAPITULOS_3D } from '../../conteudo/ids';
import { visibilidadeDoPainel, rolagemParaLeitura } from './celular';
import { forcaDoClarao } from './clarao';
import { type EntradaDasParadas, type EntradaDasParadasDoDesktop, type Faixa, paradasDoCelular, paradasDoDesktop, proximaParada } from './paradas';
import { estagioDaRolagem, suavizarDegrau } from './rolagem';

const JANELA = 800;
const em = (lista: readonly number[], k: number) => lista[k] ?? 0;
const ALTURAS = [1680, 1680, 1680, 1680, 1680, 1680, 2560, 4400];
const TOPOS = ALTURAS.map((_, k) => ALTURAS.slice(0, k).reduce((soma, a) => soma + a, 0));
const TOPO_DO_CONTATO = em(TOPOS, 7) + em(ALTURAS, 7);
const ALTURA_DO_CONTATO = 900;
const VISTA = { topo: em(TOPOS, 7) + 350, altura: 2560 };
const FICHAS = { topo: VISTA.topo + VISTA.altura + 36, altura: 1300 };

function entrada(parcial: Partial<EntradaDasParadas> = {}): EntradaDasParadas {
  return {
    geometria: { topos: TOPOS, alturas: ALTURAS, alturaDocumento: TOPO_DO_CONTATO + ALTURA_DO_CONTATO },
    alturaJanela: JANELA,
    vista: VISTA,
    fichas: FICHAS,
    contato: { topo: TOPO_DO_CONTATO, altura: ALTURA_DO_CONTATO },
    ...parcial,
  };
}

const indice = (id: string) => CAPITULOS_3D.findIndex((c) => c === id);
const maximo = TOPO_DO_CONTATO + ALTURA_DO_CONTATO - JANELA;

describe('paradasDoCelular', () => {
  const paradas = paradasDoCelular(entrada());
  const estagio = (rolagem: number) => estagioDaRolagem(entrada().geometria, rolagem, JANELA);
  const de = (rotulo: string) => {
    const achada = paradas.find((p) => p.rotulo === rotulo);
    expect(achada, rotulo).toBeDefined();
    return achada?.de ?? -1;
  };

  it('começa no hero, termina no fim do documento e anda sempre para a frente', () => {
    expect(paradas[0]).toMatchObject({ rotulo: 'hero', de: 0, ate: 0 });
    expect(paradas.at(-1)?.ate).toBe(maximo);
    for (let k = 1; k < paradas.length; k++) {
      expect(paradas[k]?.de, paradas[k]?.rotulo).toBeGreaterThan(paradas[k - 1]?.de ?? Infinity);
    }
  });

  it('na leitura da abertura o painel está inteiro', () => {
    const rolagem = de('abertura');
    expect(rolagem).toBe(rolagemParaLeitura(em(TOPOS, 0), em(ALTURAS, 0), JANELA, 0.46));
    const e = estagio(rolagem);
    expect(e.indice).toBe(0);
    expect(visibilidadeDoPainel(e.dentro, true)).toBe(1);
  });

  it.each(['bit', 'harness', 'firjan', 'numeros', 'trajetoria'])('em %s o painel está inteiro', (id) => {
    const e = estagio(de(id));
    expect(e.indice).toBe(indice(id));
    expect(visibilidadeDoPainel(e.dentro, false)).toBe(1);
  });

  it('o mergulho tem 3 paradas com a câmera em repouso e nenhuma cai no clarão', () => {
    const doMergulho = paradas.filter((p) => p.rotulo.startsWith('mergulho'));
    expect(doMergulho).toHaveLength(3);
    for (const p of doMergulho) {
      const e = estagio(p.de);
      expect(e.indice).toBe(indice('mergulho'));
      expect(e.posicao).toBeLessThan(indice('mergulho') + 0.1);
    }
    for (const p of paradas) expect(forcaDoClarao(estagio(p.de).posicao, indice('mergulho')), p.rotulo).toBe(0);
  });

  it('a sala tem 6 paradas, uma por passo do passeio', () => {
    const passos = paradas.filter((p) => p.rotulo.startsWith('sala-'));
    expect(passos).toHaveLength(6);
    passos.forEach((p, k) => {
      const fracao = Math.min(1, Math.max(0, (JANELA / 2 - (VISTA.topo - p.de)) / VISTA.altura));
      const passo = suavizarDegrau(0.04, 0.96, fracao) * 5;
      expect(passo, p.rotulo).toBeCloseTo(k, 1);
      expect(estagio(p.de).indice).toBe(indice('sala'));
    });
  });

  it('as fichas e o contato são faixas livres: a janela percorre o conteúdo inteiro', () => {
    const fichas = paradas.find((p) => p.rotulo === 'fichas');
    expect(fichas).toBeDefined();
    expect((fichas?.ate ?? 0) + JANELA).toBeGreaterThanOrEqual(FICHAS.topo + FICHAS.altura);
    expect(fichas?.de).toBeLessThanOrEqual(FICHAS.topo);
    const contato = paradas.at(-1);
    expect(contato).toMatchObject({ rotulo: 'contato', de: TOPO_DO_CONTATO, ate: maximo });
  });

  it('tudo cabe no documento, mesmo com a janela maior que a página', () => {
    for (const p of paradas) {
      expect(p.de).toBeGreaterThanOrEqual(0);
      expect(p.ate).toBeLessThanOrEqual(maximo);
      expect(p.ate).toBeGreaterThanOrEqual(p.de);
    }
    const curta = paradasDoCelular(
      entrada({ geometria: { topos: [0], alturas: [500], alturaDocumento: 500 }, vista: null, fichas: null, contato: null }),
    );
    expect(curta.every((p) => p.de === 0 && p.ate === 0)).toBe(true);
  });

  it('sem sala, fichas ou contato medidos, não inventa parada', () => {
    const sem = paradasDoCelular(entrada({ vista: null, fichas: null, contato: null }));
    expect(sem.some((p) => p.rotulo.startsWith('sala-') || p.rotulo === 'fichas' || p.rotulo === 'contato')).toBe(false);
  });
});

describe('paradasDoDesktop', () => {
  const TOPOS_D = [64, 900, 1758, 2469, 3180, 4620, 5315, 8375];
  const ALTURAS_D = [836, 858, 711, 711, 1440, 694, 3060, 1637];
  const CONTEUDOS: (Faixa | null)[] = [
    null,
    { topo: 1009, altura: 677 },
    { topo: 1867, altura: 530 },
    { topo: 2578, altura: 531 },
    { topo: 3289, altura: 217 },
    { topo: 4729, altura: 514 },
    null,
    null,
  ];
  const CONTATO_D = { topo: 10012, altura: 748 };
  const montar = (janela: number, parcial: Partial<EntradaDasParadasDoDesktop> = {}): EntradaDasParadasDoDesktop => ({
    geometria: { topos: TOPOS_D, alturas: ALTURAS_D, alturaDocumento: 10760 },
    alturaJanela: janela,
    vista: { topo: 8483, altura: 738 },
    fichas: { topo: 8790, altura: 1132 },
    contato: CONTATO_D,
    conteudos: CONTEUDOS,
    ...parcial,
  });
  const maximoD = 10760 - 900;
  const paradas = paradasDoDesktop(montar(900));
  const estagio = (rolagem: number) => estagioDaRolagem(montar(900).geometria, rolagem, 900);
  const faixaDe = (id: string) => CONTEUDOS[indice(id)] ?? { topo: 0, altura: 0 };
  const achar = (rotulo: string) => paradas.find((p) => p.rotulo === rotulo);

  it('só tem paradas ponto, começa no hero, anda sempre para a frente e termina no fim do documento', () => {
    expect(paradas[0]).toMatchObject({ rotulo: 'hero', de: 0, ate: 0 });
    for (let k = 1; k < paradas.length; k++) {
      expect(paradas[k]?.de, paradas[k]?.rotulo).toBeGreaterThan(paradas[k - 1]?.de ?? Infinity);
    }
    expect(paradas.every((p) => p.de === p.ate && p.de >= 0 && p.de <= maximoD)).toBe(true);
    expect(paradas.at(-1)).toMatchObject({ rotulo: 'contato', de: maximoD });
  });

  it.each(['bit', 'harness', 'firjan', 'trajetoria'])('em %s o texto cabe inteiro na janela e o 3D está em repouso no capítulo', (id) => {
    const parada = achar(id);
    expect(parada, id).toBeDefined();
    const rolagem = parada?.de ?? -1;
    const texto = faixaDe(id);
    expect(texto.topo - rolagem).toBeGreaterThanOrEqual(24);
    expect(texto.topo + texto.altura - rolagem).toBeLessThanOrEqual(900 - 24);
    const e = estagio(rolagem);
    expect(e.indice).toBe(indice(id));
    expect(e.posicao).toBe(indice(id));
  });

  it('os números têm dois momentos, ambos com a câmera na etapa dela, e o texto preso à vista no primeiro', () => {
    const primeiro = achar('numeros');
    const segundo = achar('numeros-2');
    expect(primeiro).toBeDefined();
    expect(segundo?.de ?? 0).toBeGreaterThan(primeiro?.de ?? Infinity);
    for (const p of [primeiro, segundo]) {
      const e = estagio(p?.de ?? 0);
      expect(e.indice).toBe(indice('numeros'));
      expect(e.posicao).toBe(indice('numeros'));
    }
    const texto = faixaDe('numeros');
    expect(texto.topo - (primeiro?.de ?? 0)).toBeGreaterThanOrEqual(24);
    expect(texto.topo + texto.altura - (primeiro?.de ?? 0)).toBeLessThanOrEqual(900 - 24);
  });

  it('o mergulho tem 3 paradas em repouso e nenhuma cai no clarão', () => {
    const doMergulho = paradas.filter((p) => p.rotulo.startsWith('mergulho'));
    expect(doMergulho).toHaveLength(3);
    for (const p of paradas) expect(forcaDoClarao(estagio(p.de).posicao, indice('mergulho')), p.rotulo).toBe(0);
    for (const p of doMergulho) expect(estagio(p.de).posicao).toBeLessThan(indice('mergulho') + 0.1);
  });

  it('a sala é coberta por paradas que se sobrepõem, a primeira no topo da seção e a última no fim dela', () => {
    const sala = paradas.filter((p) => p.rotulo === 'sala' || p.rotulo.startsWith('sala-'));
    expect(sala.length).toBeGreaterThanOrEqual(2);
    expect(sala[0]?.de).toBe(8375);
    expect((sala.at(-1)?.de ?? 0) + 900).toBe(8375 + 1637);
    sala.slice(1).forEach((p, k) => expect(p.de - (sala[k]?.de ?? 0)).toBeLessThanOrEqual(900 * 0.85 + 1));
    expect(estagio(sala[0]?.de ?? 0).posicao).toBe(indice('sala'));
  });

  it('com janela baixa, o capítulo mais alto que a janela vira paradas sobrepostas e o texto inteiro fica alcançável', () => {
    const baixa = paradasDoDesktop(montar(600)).filter((p) => p.rotulo === 'bit' || p.rotulo.startsWith('bit-'));
    expect(baixa.length).toBeGreaterThanOrEqual(2);
    const texto = faixaDe('bit');
    expect(texto.topo - (baixa[0]?.de ?? 0)).toBeGreaterThanOrEqual(24);
    expect(texto.topo + texto.altura - (baixa.at(-1)?.de ?? 0)).toBeLessThanOrEqual(600 - 24);
    baixa.slice(1).forEach((p, k) => expect(p.de - (baixa[k]?.de ?? 0)).toBeLessThanOrEqual(600 * 0.85 + 1));
  });

  it('sem medida de conteúdo não inventa parada de capítulo', () => {
    const sem = paradasDoDesktop(montar(900, { conteudos: [] }));
    expect(sem.some((p) => ['bit', 'harness', 'firjan', 'numeros', 'trajetoria'].includes(p.rotulo))).toBe(false);
  });
});

describe('proximaParada', () => {
  const pontos = [0, 1000, 2000].map((de, k) => ({ rotulo: `p${k}`, de, ate: de }));
  it('anda uma parada por passo, para baixo e para cima', () => {
    expect(proximaParada(pontos, 0, 1)).toBe(1000);
    expect(proximaParada(pontos, 1000, 1)).toBe(2000);
    expect(proximaParada(pontos, 1000, -1)).toBe(0);
    expect(proximaParada(pontos, 2000, -1)).toBe(1000);
  });
  it('no meio de uma animação vai à parada mais próxima na direção', () => {
    expect(proximaParada(pontos, 400, 1)).toBe(1000);
    expect(proximaParada(pontos, 400, -1)).toBe(0);
  });
  it('nas pontas da página não há destino', () => {
    expect(proximaParada(pontos, 2000, 1)).toBeNull();
    expect(proximaParada(pontos, 0, -1)).toBeNull();
    expect(proximaParada([], 10, 1)).toBeNull();
  });
});