import { describe, expect, it } from 'vitest';
import type { CapituloId } from '../../conteudo/ids';
import { pesosDasSecoes } from '../nucleo/rolagem';
import { misturarFormas } from './mistura';

const IDS: readonly CapituloId[] = ['abertura', 'bit', 'harness', 'firjan', 'numeros', 'trajetoria', 'mergulho', 'sala'];
const quadro = (posicao: number, ids: readonly CapituloId[] = IDS) => ({
  posicao,
  ids,
  pesos: pesosDasSecoes(posicao, ids.length),
});
const soma = (m: ReturnType<typeof misturarFormas>) =>
  m.constelacao + m.harness + m.firjan + m.trajetoria + m.extras.reduce((a, b) => a + b, 0);

describe('mistura das formas pela posição global', () => {
  it('em 2,5: metade harness, metade Firjan, turbulência no máximo', () => {
    const m = misturarFormas(quadro(2.5), []);
    expect(m.harness).toBeCloseTo(0.5);
    expect(m.firjan).toBeCloseTo(0.5);
    expect(m.constelacao).toBe(0);
    expect(m.trajetoria).toBe(0);
    expect(m.heroi).toBe(0);
    expect(m.turbulencia).toBeCloseTo(1);
  });

  it('lendo a trajetória: a forma dela inteira, sem turbulência', () => {
    const m = misturarFormas(quadro(5), []);
    expect(m.trajetoria).toBe(1);
    expect(m.turbulencia).toBeCloseTo(0);
  });

  it('a abertura é a constelação e o herói', () => {
    const m = misturarFormas(quadro(0), []);
    expect(m.constelacao).toBe(1);
    expect(m.heroi).toBe(1);
  });

  it('capítulo sem forma registrada cai na constelação; registrado, vai para a vaga dele', () => {
    expect(misturarFormas(quadro(1), []).constelacao).toBe(1);
    const m = misturarFormas(quadro(1), ['numeros', 'bit']);
    expect(m.extras).toEqual([0, 1]);
    expect(m.constelacao).toBe(0);
  });

  it('página com menos seções usa o índice da página', () => {
    const m = misturarFormas(quadro(0.5, ['abertura', 'harness']), []);
    expect(m.constelacao).toBeCloseTo(0.5);
    expect(m.harness).toBeCloseTo(0.5);
  });

  it('forma recém-registrada entra em rampa: o resto do peso fica na constelação', () => {
    const m = misturarFormas(quadro(1), ['bit'], [0.25]);
    expect(m.extras[0]).toBeCloseTo(0.25);
    expect(m.constelacao).toBeCloseTo(0.75);
    expect(soma(m)).toBeCloseTo(1);
  });

  it('sem entrada informada a vaga já está inteira', () => {
    expect(misturarFormas(quadro(1), ['bit']).extras).toEqual([1]);
  });

  it('os pesos somam 1 ao longo de toda a rolagem', () => {
    for (let p = 0; p <= IDS.length - 1; p += 0.13) {
      expect(soma(misturarFormas(quadro(p), ['bit']))).toBeCloseTo(1);
    }
  });
});
