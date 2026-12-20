import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  enquadramentoNoCelular,
  ehCelular,
  LARGURA_MAXIMA_DO_CELULAR,
  rolagemParaLeitura,
  topoDoPalco,
  visibilidadeDoPainel,
} from './celular';

describe('limiar do celular', () => {
  it('é um só: 760 px, inclusive, e o CSS da home usa o mesmo número', () => {
    expect(LARGURA_MAXIMA_DO_CELULAR).toBe(760);
    expect(ehCelular(390)).toBe(true);
    expect(ehCelular(760)).toBe(true);
    expect(ehCelular(761)).toBe(false);
    expect(ehCelular(1440)).toBe(false);
    const home = readFileSync(join(process.cwd(), 'src', 'layouts', 'Home.astro'), 'utf8');
    expect(home).toContain(`@media (max-width: ${LARGURA_MAXIMA_DO_CELULAR}px)`);
  });
});

describe('layout de painel desde a primeira pintura', () => {
  const home = readFileSync(join(process.cwd(), 'src', 'layouts', 'Home.astro'), 'utf8');
  const base = readFileSync(join(process.cwd(), 'src', 'layouts', 'Base.astro'), 'utf8');
  const carga = readFileSync(join(process.cwd(), 'src', 'tres', 'nucleo', 'carga.ts'), 'utf8');

  it('um script inline no head só liga data-tres e data-painel depois dos sinais baratos e da sonda de WebGL, no mesmo limiar do CSS', () => {
    const script = /<script is:inline slot="head">([\s\S]*?)<\/script>/.exec(home)?.[1] ?? '';
    expect(script).toContain(`(max-width: ${LARGURA_MAXIMA_DO_CELULAR}px)`);
    expect(script).toContain('(prefers-reduced-motion: reduce)');
    expect(script).toContain('saveData');
    expect(script).toContain("dataset.painel='on'");
    const sinais = Math.max(script.indexOf('saveData'), script.indexOf('(prefers-reduced-motion: reduce)'));
    const sonda = script.indexOf("getContext('webgl2')");
    expect(sonda).toBeGreaterThan(sinais);
    expect(script).toContain('loseContext');
    expect(script.indexOf("dataset.tres='on'")).toBeGreaterThan(sonda);
    expect(script.indexOf("dataset.painel='on'")).toBeGreaterThan(sonda);
    expect(base).toContain('<slot name="head" />');
  });

  it('a queda do 3D nunca mexe no data-painel: o layout não reflui depois da primeira pintura', () => {
    const iniciar = readFileSync(join(process.cwd(), 'src', 'tres', 'nucleo', 'iniciar.ts'), 'utf8');
    expect(carga).not.toContain('dataset.painel');
    expect(iniciar).not.toContain('dataset.painel');
    expect(iniciar).not.toContain('delete raiz');
  });

  it('a condução dos painéis é um módulo leve, importado de forma estática pela home e sem three', () => {
    const paineis = readFileSync(join(process.cwd(), 'src', 'tres', 'nucleo', 'paineis.ts'), 'utf8');
    expect(home).toContain("import '../tres/nucleo/paineis';");
    expect(paineis).not.toMatch(/from 'three/);
    expect(paineis).toContain(':focus-visible');
    expect(paineis).toContain("addEventListener('scroll'");
  });

  it('o palco decide celular por matchMedia, a mesma consulta do CSS', () => {
    const palco = readFileSync(join(process.cwd(), 'src', 'tres', 'nucleo', 'palco.ts'), 'utf8');
    expect(palco).toContain('consultaDoCelular()');
    expect(palco).not.toContain('ehCelular(');
  });
});

describe('visibilidadeDoPainel', () => {
  it('capítulo: escondido no começo, cheio na leitura, escondido ao sair', () => {
    expect(visibilidadeDoPainel(0, false)).toBe(0);
    expect(visibilidadeDoPainel(0.02, false)).toBe(0);
    expect(visibilidadeDoPainel(0.3, false)).toBe(1);
    expect(visibilidadeDoPainel(0.075, false)).toBeGreaterThan(0.3);
    expect(visibilidadeDoPainel(0.075, false)).toBeLessThan(0.7);
    expect(visibilidadeDoPainel(0.565, false)).toBeGreaterThan(0.3);
    expect(visibilidadeDoPainel(0.565, false)).toBeLessThan(0.7);
    expect(visibilidadeDoPainel(0.62, false)).toBe(0);
    expect(visibilidadeDoPainel(1, false)).toBe(0);
  });
  it('abertura: o painel só entra depois que o título esmaeceu', () => {
    expect(visibilidadeDoPainel(0.24, true)).toBe(0);
    expect(visibilidadeDoPainel(0.46, true)).toBe(1);
    expect(visibilidadeDoPainel(0.7, true)).toBe(0);
  });
});

describe('enquadramentoNoCelular', () => {
  const todos = Array.from({ length: 8 }, () => 1);
  const pesos = [0, 1, 0, 0, 0, 0, 0, 0];

  it('sem painel visível, o palco ocupa a tela sem zoom nem deslocamento extra', () => {
    const r = enquadramentoNoCelular({ alturaJanela: 844, topoDoPainel: 844, barra: 56, pesos, zooms: todos });
    expect(r.zoom).toBeCloseTo(1, 2);
    expect(r.sy).toBeCloseTo((422 - 450) / 844, 4);
  });

  it('com o painel subindo, o palco sobe e encolhe para caber acima dele', () => {
    const r = enquadramentoNoCelular({ alturaJanela: 844, topoDoPainel: 400, barra: 56, pesos, zooms: todos });
    expect(r.sy).toBeCloseTo((422 - 228) / 844, 4);
    expect(r.zoom).toBeCloseTo(1 / (1 + ((788 * 0.96) / 344 - 1)), 3);
  });

  it('o peso do zoom do capítulo atenua o encolhimento', () => {
    const cheio = enquadramentoNoCelular({ alturaJanela: 844, topoDoPainel: 400, barra: 56, pesos, zooms: todos });
    const leve = enquadramentoNoCelular({
      alturaJanela: 844,
      topoDoPainel: 400,
      barra: 56,
      pesos,
      zooms: [1, 0.4, 1, 1, 1, 1, 1, 1],
    });
    expect(leve.zoom).toBeGreaterThan(cheio.zoom);
    expect(leve.zoom).toBeLessThan(1);
  });

  it('painel até a barra do topo não gera NaN nem zoom infinito', () => {
    const r = enquadramentoNoCelular({ alturaJanela: 844, topoDoPainel: 40, barra: 56, pesos, zooms: todos });
    expect(Number.isFinite(r.sy)).toBe(true);
    expect(r.zoom).toBeGreaterThan(0.3);
  });
});

describe('topoDoPalco', () => {
  it('sem painel, título nem contato: a janela inteira', () => {
    expect(topoDoPalco({ alturaJanela: 844, paineis: [{ visibilidade: 0, altura: 400 }], titulo: null, contato: null })).toBe(844);
  });
  it('painel visível desconta a altura dele; meio visível, metade', () => {
    expect(topoDoPalco({ alturaJanela: 844, paineis: [{ visibilidade: 1, altura: 400 }], titulo: null, contato: null })).toBe(444);
    expect(topoDoPalco({ alturaJanela: 844, paineis: [{ visibilidade: 0.5, altura: 400 }], titulo: null, contato: null })).toBe(644);
  });
  it('o título da abertura limita o palco acima dele, com folga de 16 px', () => {
    expect(
      topoDoPalco({ alturaJanela: 844, paineis: [], titulo: { opacidade: 1, topo: 600 }, contato: null }),
    ).toBe(584);
  });
  it('o contato limita o palco, mas nunca abaixo de 42% da janela', () => {
    expect(topoDoPalco({ alturaJanela: 844, paineis: [], titulo: null, contato: { topo: 700 } })).toBe(682);
    expect(topoDoPalco({ alturaJanela: 844, paineis: [], titulo: null, contato: { topo: 100 } })).toBeCloseTo(844 * 0.42);
    expect(topoDoPalco({ alturaJanela: 844, paineis: [], titulo: null, contato: { topo: 900 } })).toBe(844);
  });
});

describe('rolagemParaLeitura (foco por teclado em painel escondido)', () => {
  it('leva a rolagem ao ponto em que a fração da seção sob o meio da janela é a pedida', () => {
    expect(rolagemParaLeitura(2000, 1800, 844, 0.3)).toBeCloseTo(2000 + 0.3 * 1800 - 422);
  });
  it('nunca devolve rolagem negativa', () => {
    expect(rolagemParaLeitura(0, 1800, 844, 0.1)).toBe(0);
  });
});
