import { describe, expect, it } from 'vitest';
import {
  barrasDaFaixa,
  distribuirEmSubLinhas,
  FAIXAS,
  indiceDoMes,
  ITENS,
  LARGURA_DE_REFERENCIA,
  larguraDoRotulo,
  montarLinhaDoTempo,
  periodoCurto,
  periodoLongo,
  resolverFim,
  type BarraNaTela,
  type ItemDaLinhaDoTempo,
} from './linha-do-tempo';

const AGORA = new Date(Date.UTC(2027, 2, 15, 12));
const TEXTOS = {
  pt: { atual: 'atual', hoje: 'hoje', ate: 'até' },
  en: { atual: 'current', hoje: 'today', ate: 'to' },
} as const;

function item(id: string): ItemDaLinhaDoTempo {
  const achado = ITENS.find((i) => i.id === id);
  if (achado === undefined) throw new Error(`item ${id} ausente`);
  return achado;
}

const linhaDe = (subLinhas: readonly { item: ItemDaLinhaDoTempo }[][], id: string) =>
  subLinhas.findIndex((linha) => linha.some((barra) => barra.item.id === id));

describe('linha do tempo em faixas', () => {
  it('tem os 8 itens do plano: a faixa de trabalho é Randstad e Firjan (decisão do dono, 21/12)', () => {
    expect(ITENS.map((i) => i.id)).toEqual(['randstad', 'firjan', 'ads', 'pos-cloud', 'mba', 'bit', 'harness-claude', 'diegomello-me']);
    expect(FAIXAS.map((faixa) => ITENS.filter((i) => i.faixa === faixa).length)).toEqual([2, 3, 3]);
  });

  it('"hoje" resolve para o mês da data passada; um mês fechado fica como está', () => {
    expect(resolverFim('hoje', AGORA)).toBe('2027-03');
    expect(resolverFim('hoje', new Date(Date.UTC(2026, 11, 31, 23, 59)))).toBe('2026-12');
    expect(resolverFim('hoje', new Date(Date.UTC(2031, 0, 1)))).toBe('2031-01');
    expect(resolverFim('2021-06', AGORA)).toBe('2021-06');
  });

  it('Randstad (até jun 2021) e Firjan (desde jul 2021) dividem a sub-linha; os projetos sobrepostos, não', () => {
    const trabalho = distribuirEmSubLinhas(barrasDaFaixa('trabalho', AGORA));
    expect(linhaDe(trabalho, 'randstad')).toBe(0);
    expect(linhaDe(trabalho, 'firjan')).toBe(0);
    expect(trabalho).toHaveLength(1);
    const projetos = distribuirEmSubLinhas(barrasDaFaixa('projetos', AGORA));
    expect(['bit', 'harness-claude', 'diegomello-me'].map((id) => linhaDe(projetos, id))).toEqual([0, 1, 2]);
  });

  it('sub-linhas: o que se toca no mesmo mês se sobrepõe; o que vem depois reaproveita a linha', () => {
    const b = (inicio: number, fim: number) => ({ inicio, fim });
    expect(distribuirEmSubLinhas([b(0, 5), b(5, 9), b(6, 8), b(10, 12)])).toEqual([
      [b(0, 5), b(6, 8), b(10, 12)],
      [b(5, 9)],
    ]);
    expect(distribuirEmSubLinhas([b(4, 9), b(0, 2)])).toEqual([[b(0, 2), b(4, 9)]]);
    expect(distribuirEmSubLinhas([])).toEqual([]);
  });

  it('nenhuma barra tem fim antes do início, hoje e na data de referência', () => {
    for (const agora of [AGORA, new Date()]) {
      for (const faixa of FAIXAS) {
        const barras = barrasDaFaixa(faixa, agora);
        expect(barras).toHaveLength(faixa === 'trabalho' ? 2 : 3);
        for (const barra of barras) expect(barra.fim, barra.item.id).toBeGreaterThanOrEqual(barra.inicio);
      }
    }
    for (const i of ITENS) {
      if (i.fim !== 'hoje') expect(indiceDoMes(i.fim), i.id).toBeGreaterThanOrEqual(indiceDoMes(i.inicio));
    }
  });

  it('os itens com fim "hoje" são exatamente Firjan, Bit, harness-claude e diegomello.me', () => {
    expect(ITENS.filter((i) => i.fim === 'hoje').map((i) => i.id)).toEqual(['firjan', 'bit', 'harness-claude', 'diegomello-me']);
    const atuais = FAIXAS.flatMap((faixa) => barrasDaFaixa(faixa, AGORA)).filter((barra) => barra.atual);
    expect(atuais.map((barra) => barra.item.id).sort()).toEqual(['bit', 'diegomello-me', 'firjan', 'harness-claude']);
  });

  it('a Firjan é uma barra só, de julho de 2021 até hoje, de analista desenvolvedor a Tech Lead, sem ano de promoção', () => {
    const firjan = item('firjan');
    expect(ITENS.filter((i) => i.rotulo.pt.includes('Firjan'))).toHaveLength(1);
    expect(firjan.inicio).toBe('2021-07');
    expect(firjan.fim).toBe('hoje');
    expect(firjan.rotulo).toEqual({
      pt: 'Firjan · de analista desenvolvedor a Tech Lead',
      en: 'Firjan · from developer analyst to Tech Lead',
    });
    for (const texto of [...Object.values(firjan.rotulo), ...Object.values(firjan.detalhe), ...Object.values(firjan.nome)]) {
      expect(texto).not.toMatch(/\b20\d\d\b/);
    }
  });

  it('período curto e longo, com mês só onde o mês é conhecido', () => {
    expect(periodoCurto(item('randstad'), 'pt', TEXTOS.pt)).toBe('nov 2015 – jun 2021');
    expect(periodoCurto(item('ads'), 'pt', TEXTOS.pt)).toBe('2015 – 2018');
    expect(periodoCurto(item('firjan'), 'pt', TEXTOS.pt)).toBe('jul 2021 – hoje');
    expect(periodoCurto(item('firjan'), 'en', TEXTOS.en)).toBe('Jul 2021 – today');
    expect(periodoCurto(item('bit'), 'en', TEXTOS.en)).toBe('2022 – today');
    expect(periodoLongo(item('firjan'), 'pt', TEXTOS.pt)).toBe('julho de 2021 até hoje');
    expect(periodoLongo(item('firjan'), 'en', TEXTOS.en)).toBe('July 2021 to today');
    expect(periodoLongo(item('mba'), 'pt', TEXTOS.pt)).toBe('2021 até 2023');
  });

  describe.each(['pt', 'en'] as const)('desenho em %s', (idioma) => {
    const tela = montarLinhaDoTempo(AGORA, idioma, TEXTOS[idioma]);

    it('as três faixas, na ordem, com todos os itens uma vez', () => {
      expect(tela.faixas.map((f) => f.faixa)).toEqual([...FAIXAS]);
      const ids = tela.faixas.flatMap((f) => f.subLinhas.flat().map((b) => b.id));
      expect(ids.sort()).toEqual(ITENS.map((i) => i.id).sort());
    });

    it('toda barra fica dentro do eixo, e o que é atual chega ao fim dele', () => {
      const barras = tela.faixas.flatMap((f) => f.subLinhas.flat());
      expect(barras).toHaveLength(8);
      expect(barras.filter((b) => b.atual)).toHaveLength(4);
      for (const barra of barras) {
        expect(barra.esquerda, barra.id).toBeGreaterThanOrEqual(0);
        expect(barra.largura, barra.id).toBeGreaterThan(0);
        expect(barra.esquerda + barra.largura, barra.id).toBeLessThanOrEqual(100.0001);
        if (barra.atual) expect(barra.esquerda + barra.largura, barra.id).toBeCloseTo(100, 6);
      }
    });

    it('o eixo vai de 2015, na borda esquerda, até o ano de hoje', () => {
      expect(tela.marcas[0]).toMatchObject({ ano: 2015, posicao: 0 });
      expect(tela.marcas.map((m) => m.ano)).toEqual([2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027]);
      expect(tela.marcas.filter((m) => !m.secundaria).map((m) => m.ano)).toEqual([2015, 2018, 2021, 2024, 2027]);
      expect(tela.marcas.filter((m) => m.ano >= 2026).every((m) => !m.visivel)).toBe(true);
    });

    it.each([
      ['na data de referência', AGORA],
      ['hoje', new Date()],
      ['daqui a 10 anos', new Date(Date.UTC(2036, 5, 1))],
    ])('na largura de referência, nenhum rótulo invade outra barra nem sai do eixo (%s)', (_quando, agora) => {
      const desenho = montarLinhaDoTempo(agora, idioma, TEXTOS[idioma]);
      expect(LARGURA_DE_REFERENCIA).toBeGreaterThan(300);
      expect(desenho.faixas.flatMap((f) => f.subLinhas.flat())).toHaveLength(8);
      const px = (pct: number) => (pct / 100) * LARGURA_DE_REFERENCIA;
      const invasoes: string[] = [];
      const caixaDoRotulo = (barra: BarraNaTela): [number, number] => {
        const largura = larguraDoRotulo(barra, TEXTOS[idioma].atual);
        const x0 = px(barra.esquerda);
        const x1 = px(barra.esquerda + barra.largura);
        if (barra.lado === 'dentro') return [x0, x0 + largura];
        return barra.lado === 'direita' ? [x1, x1 + largura] : [x0 - largura, x0];
      };
      const cruza = (a: [number, number], b: [number, number]) => a[0] < b[1] - 0.01 && a[1] > b[0] + 0.01;
      for (const linha of desenho.faixas.flatMap((f) => f.subLinhas)) {
        for (const barra of linha) {
          const caixa = caixaDoRotulo(barra);
          const propria: [number, number] = [px(barra.esquerda), px(barra.esquerda + barra.largura)];
          if (barra.lado === 'dentro' && caixa[1] > propria[1] + 0.01) invasoes.push(`${barra.id} não cabe na barra`);
          if (caixa[0] < -0.01 || caixa[1] > LARGURA_DE_REFERENCIA + 0.01) invasoes.push(`${barra.id} sai do eixo`);
          for (const outra of linha.filter((o) => o.id !== barra.id)) {
            const dela: [number, number] = [px(outra.esquerda), px(outra.esquerda + outra.largura)];
            if (cruza(caixa, dela)) invasoes.push(`${barra.id} invade a barra ${outra.id}`);
            if (outra.lado !== 'dentro' && cruza(caixa, caixaDoRotulo(outra))) invasoes.push(`${barra.id} cruza o rótulo ${outra.id}`);
          }
        }
      }
      expect(invasoes).toEqual([]);
    });
  });
});
