import { describe, expect, it } from 'vitest';
import { ajustarPorQuadros, escolherNivel, JanelaDeFps } from './qualidade';
import type { SinaisDoAparelho } from './tipos';

const bom: SinaisDoAparelho = {
  webgl: true,
  reduzirMovimento: false,
  economizarDados: false,
  memoriaGb: 8,
  nucleos: 8,
  larguraCss: 1440,
};

describe('escolherNivel', () => {
  it('devolve estatico sem WebGL', () => {
    expect(escolherNivel({ ...bom, webgl: false })).toBe('estatico');
  });
  it('devolve estatico com reduzirMovimento', () => {
    expect(escolherNivel({ ...bom, reduzirMovimento: true })).toBe('estatico');
  });
  it('devolve estatico com economizarDados', () => {
    expect(escolherNivel({ ...bom, economizarDados: true })).toBe('estatico');
  });
  it('devolve medio com memoria de 2 GB ou menos', () => {
    expect(escolherNivel({ ...bom, memoriaGb: 2 })).toBe('medio');
    expect(escolherNivel({ ...bom, memoriaGb: 0.5 })).toBe('medio');
  });
  it('devolve medio com 2 nucleos ou menos', () => {
    expect(escolherNivel({ ...bom, nucleos: 2 })).toBe('medio');
    expect(escolherNivel({ ...bom, nucleos: 1 })).toBe('medio');
  });
  it('4 nucleos (iPhone) seguem em alto', () => {
    expect(escolherNivel({ ...bom, nucleos: 4 })).toBe('alto');
  });
  it('devolve alto no resto, inclusive com sinais desconhecidos', () => {
    expect(escolherNivel(bom)).toBe('alto');
    expect(escolherNivel({ ...bom, memoriaGb: 4, nucleos: 6 })).toBe('alto');
    expect(escolherNivel({ ...bom, memoriaGb: null, nucleos: null })).toBe('alto');
  });
});

describe('JanelaDeFps', () => {
  const encher = (janela: JanelaDeFps, n: number, fps: number) => {
    for (let i = 0; i < n; i++) janela.empurrar(fps);
  };

  it('conta as amostras até o limite da janela e não passa dele', () => {
    const janela = new JanelaDeFps();
    encher(janela, 40, 60);
    expect(janela.total).toBe(40);
    encher(janela, 200, 60);
    expect(janela.total).toBe(90);
  });
  it('não muda com menos de 90 amostras', () => {
    const janela = new JanelaDeFps();
    encher(janela, 89, 10);
    expect(janela.ajustar('alto')).toBe('alto');
  });
  it('rebaixa com 90 amostras de mediana 25 e mantém com 30', () => {
    const lenta = new JanelaDeFps();
    encher(lenta, 90, 25);
    expect(lenta.ajustar('alto')).toBe('medio');
    expect(lenta.ajustar('medio')).toBe('estatico');
    const boa = new JanelaDeFps();
    encher(boa, 90, 30);
    expect(boa.ajustar('alto')).toBe('alto');
  });
  it('só as últimas 90 contam: a janela esquece as antigas', () => {
    const janela = new JanelaDeFps();
    encher(janela, 90, 10);
    encher(janela, 90, 60);
    expect(janela.mediana()).toBe(60);
    expect(janela.ajustar('alto')).toBe('alto');
  });
  it('a mediana é de verdade, par e ímpar, em qualquer posição do anel', () => {
    const janela = new JanelaDeFps();
    encher(janela, 7, 99);
    for (let i = 0; i < 90; i++) janela.empurrar(i < 45 ? 20 : 40);
    expect(janela.mediana()).toBe(30);
    janela.empurrar(100);
    expect(janela.mediana()).toBe(40);
  });
  it('limpar zera a janela', () => {
    const janela = new JanelaDeFps();
    encher(janela, 90, 5);
    janela.limpar();
    expect(janela.total).toBe(0);
    expect(janela.ajustar('alto')).toBe('alto');
  });
  it('estatico não muda', () => {
    const janela = new JanelaDeFps();
    encher(janela, 90, 5);
    expect(janela.ajustar('estatico')).toBe('estatico');
  });
});

describe('ajustarPorQuadros', () => {
  const amostras = (n: number, mediana: number) => Array.from({ length: n }, () => mediana);

  it('rebaixa alto para medio com 90 amostras de mediana 25', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 25))).toBe('medio');
  });
  it('rebaixa medio para estatico', () => {
    expect(ajustarPorQuadros('medio', amostras(90, 25))).toBe('estatico');
  });
  it('não muda com menos de 90 amostras', () => {
    expect(ajustarPorQuadros('alto', amostras(89, 10))).toBe('alto');
  });
  it('não muda quando a mediana é saudável', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 58))).toBe('alto');
  });
  it('30 fps estáveis não rebaixam', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 30))).toBe('alto');
    expect(ajustarPorQuadros('alto', amostras(90, 28))).toBe('alto');
  });
  it('25 fps rebaixam', () => {
    expect(ajustarPorQuadros('alto', amostras(90, 25))).toBe('medio');
  });
  it('usa a mediana: poucos picos de queda não rebaixam', () => {
    const lista = amostras(90, 60);
    for (let i = 0; i < 10; i++) lista[i] = 5;
    expect(ajustarPorQuadros('alto', lista)).toBe('alto');
  });
  it('estatico não muda', () => {
    expect(ajustarPorQuadros('estatico', amostras(90, 5))).toBe('estatico');
  });
});
