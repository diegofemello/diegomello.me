import { describe, expect, it } from 'vitest';
import { ALTURA_DO_CABO, ARQ, blocoNoEspaco, LIG } from '../../dados/arquitetura-bit';
import { LIGACOES, NOS } from '../../dados/constelacao';
import { montarLinhaDoTempo } from '../../dados/linha-do-tempo';
import { desenhosDoNivel } from './componentes';
import {
  desenhoDaCelula,
  FIRJAN,
  formaAbertura,
  formaBit,
  formaFirjan,
  formaHarness,
  formaTrajetoria,
  gerarBit,
  gradeFirjan,
  ladoDaCelula,
  layoutDaConstelacao,
  nivelDaCelula,
  NOS_DA_CONSTELACAO,
  type Vetor,
} from './formas';

const GERADORES = { formaAbertura, formaHarness, formaFirjan, formaTrajetoria, formaBit };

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
  it('tem 137 células distintas, centradas na largura, com a última linha incompleta no meio', () => {
    const grade = gradeFirjan();
    expect(grade).toHaveLength(137);
    expect(new Set(grade.map(([x, y]) => `${x.toFixed(3)}|${y.toFixed(3)}`)).size).toBe(137);
    const linhas = Math.ceil(137 / FIRJAN.colunas);
    const ultima = grade.slice((linhas - 1) * FIRJAN.colunas);
    expect(ultima.length).toBeLessThan(FIRJAN.colunas);
    expect((ultima[0]?.[0] ?? Number.NaN) + (ultima.at(-1)?.[0] ?? Number.NaN)).toBeCloseTo(0, 6);
  });

  it('as três faixas começam em linha cheia e têm um respiro maior que o das linhas entre elas', () => {
    const grade = gradeFirjan();
    const y = (celula: number) => grade[celula]?.[1] ?? Number.NaN;
    for (const inicio of [FIRJAN.moleculas, FIRJAN.organismos]) {
      expect(inicio % FIRJAN.colunas).toBe(0);
      expect(nivelDaCelula(inicio)).toBe(nivelDaCelula(inicio - 1) + 1);
      expect(y(inicio - 1) - y(inicio)).toBeCloseTo(FIRJAN.espaco + FIRJAN.vao, 6);
    }
    expect(y(0) - y(FIRJAN.colunas)).toBeCloseTo(FIRJAN.espaco, 6);
  });

  it('nenhuma célula repete o desenho da vizinha da direita nem da de baixo, no mesmo nível', () => {
    const repetidas: string[] = [];
    const desenho = (t: number) => desenhoDaCelula(t) % desenhosDoNivel(nivelDaCelula(t));
    for (let t = 0; t < FIRJAN.celulas; t++) {
      for (const vizinha of [t % FIRJAN.colunas < FIRJAN.colunas - 1 ? t + 1 : -1, t + FIRJAN.colunas]) {
        if (vizinha < 0 || vizinha >= FIRJAN.celulas || nivelDaCelula(t) !== nivelDaCelula(vizinha)) continue;
        if (desenho(t) === desenho(vizinha)) repetidas.push(`${t}-${vizinha}`);
      }
    }
    expect(repetidas).toEqual([]);
  });

  it('cada partícula cai dentro de uma célula e todas as 137 recebem partículas', () => {
    const n = 137 * 6;
    const forma = formaFirjan(n, 3);
    const grade = gradeFirjan();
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

describe('layout da constelação', () => {
  it('a folha mais solta (az-900) não pende em cauda longa da ligação com o azure', () => {
    const layout = layoutDaConstelacao();
    const posicao = (id: string) => layout[NOS_DA_CONSTELACAO.findIndex((no) => no.id === id)] ?? [0, 0, 0];
    const a = posicao('az-900');
    const b = posicao('azure');
    expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThanOrEqual(1.6);
  });
});

describe('forma do Bit (diagrama de arquitetura)', () => {
  const caixas = ARQ.map((bloco) => {
    const { centro, largura, altura, profundidade } = blocoNoEspaco(bloco);
    return {
      min: [centro[0] - largura / 2, 0, centro[2] - profundidade / 2],
      max: [centro[0] + largura / 2, altura, centro[2] + profundidade / 2],
    };
  });
  const centroDe = (id: string): Vetor => {
    const bloco = ARQ.find((item) => item.id === id);
    return bloco ? blocoNoEspaco(bloco).centro : [Number.NaN, Number.NaN, Number.NaN];
  };
  const cabos = LIG.map(([de, para]) => {
    const a = centroDe(de);
    const b = centroDe(para);
    return { a: [a[0], ALTURA_DO_CABO, a[2]], b: [b[0], ALTURA_DO_CABO, b[2]] };
  });

  const em = (v: readonly number[], e: number) => v[e] ?? Number.NaN;
  const EIXOS = [0, 1, 2];
  const ateAFace = (p: Vetor, caixa: { min: number[]; max: number[] }) => {
    const fora = EIXOS.map((e) => Math.max(em(caixa.min, e) - em(p, e), 0, em(p, e) - em(caixa.max, e)));
    if (fora.some((d) => d > 0)) return Math.hypot(...fora);
    return Math.min(...EIXOS.map((e) => Math.min(em(p, e) - em(caixa.min, e), em(caixa.max, e) - em(p, e))));
  };
  const aoSegmento = (p: Vetor, { a, b }: { a: number[]; b: number[] }) => {
    const d = EIXOS.map((e) => em(b, e) - em(a, e));
    const quadrado = EIXOS.reduce((s, e) => s + em(d, e) ** 2, 0) || 1;
    const t = Math.min(1, Math.max(0, EIXOS.reduce((s, e) => s + (em(p, e) - em(a, e)) * em(d, e), 0) / quadrado));
    return Math.hypot(...EIXOS.map((e) => em(p, e) - (em(a, e) + em(d, e) * t)));
  };

  it('todo ponto fica a no máximo 0,02 de uma face de bloco ou de um cabo no chão; todo bloco e todo cabo recebem pontos', () => {
    const n = 6000;
    const forma = formaBit(n, 7);
    const longe: number[] = [];
    const blocosUsados = new Set<number>();
    const cabosUsados = new Set<number>();
    for (let k = 0; k < n; k++) {
      const p: Vetor = [forma[k * 3] ?? Number.NaN, forma[k * 3 + 1] ?? Number.NaN, forma[k * 3 + 2] ?? Number.NaN];
      const faces = caixas.map((caixa) => ateAFace(p, caixa));
      const fios = cabos.map((cabo) => aoSegmento(p, cabo));
      const face = Math.min(...faces);
      const fio = Math.min(...fios);
      if (!(Math.min(face, fio) <= 0.02)) longe.push(k);
      else if (face <= fio) blocosUsados.add(faces.indexOf(face));
      else cabosUsados.add(fios.indexOf(fio));
    }
    expect(longe.slice(0, 5)).toEqual([]);
    expect(caixas.length).toBe(8);
    expect(blocosUsados.size).toBe(8);
    expect(cabosUsados.size).toBe(8);
  });

  it('cores em RGB linear, 3n valores finitos e não negativos', () => {
    const { posicoes, cores } = gerarBit(500, 3);
    expect(cores).toHaveLength(posicoes.length);
    expect(cores.every((valor) => Number.isFinite(valor) && valor >= 0)).toBe(true);
    expect(cores.some((valor) => valor > 0.05)).toBe(true);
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

  it('os anos ficam no eixo da linha do tempo do site e começam no primeiro ano dela', () => {
    const anos = NOS.filter((no) => no.tipo === 'ano').map((no) => Number(no.rotulo));
    const eixo = montarLinhaDoTempo(new Date(), 'pt', { atual: 'atual' }).marcas.map((marca) => marca.ano);
    expect(eixo.length).toBeGreaterThan(3);
    expect(anos.filter((ano) => !eixo.includes(ano))).toEqual([]);
    expect(Math.min(...anos)).toBe(eixo[0]);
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
