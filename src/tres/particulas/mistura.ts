import type { CapituloId } from '../../conteudo/ids';
import type { ContextoDoQuadro } from '../nucleo/tipos';

/**
 * Presença (0 a 1) de cada forma da nebulosa no quadro. Somam 1. `extras[i]` é a da i-ésima forma registrada;
 * `heroi` é a presença da abertura, do mergulho e da sala (constelação com núcleos e poeira acesa);
 * `turbulencia` = sin(pi * parte fracionária da posição): 0 lendo um capítulo, 1 no meio da transição.
 */
export interface PesosDasFormas {
  constelacao: number;
  harness: number;
  firjan: number;
  trajetoria: number;
  extras: number[];
  heroi: number;
  turbulencia: number;
}

const HEROIS: ReadonlySet<CapituloId> = new Set(['abertura', 'mergulho', 'sala']);

/**
 * Reparte os pesos das seções entre as formas. Capítulo sem forma (fixa ou registrada) cai na constelação.
 * `entradas[i]` (0 a 1, padrão 1) é a rampa da i-ésima forma registrada: o resto do peso fica na constelação.
 */
export function misturarFormas(
  quadro: Pick<ContextoDoQuadro, 'posicao' | 'ids' | 'pesos'>,
  extras: readonly CapituloId[],
  entradas: readonly number[] = [],
): PesosDasFormas {
  const mistura: PesosDasFormas = {
    constelacao: 0,
    harness: 0,
    firjan: 0,
    trajetoria: 0,
    extras: extras.map(() => 0),
    heroi: 0,
    turbulencia: 0,
  };
  quadro.ids.forEach((id, k) => {
    const peso = quadro.pesos[k] ?? 0;
    if (peso <= 0) return;
    if (HEROIS.has(id)) mistura.heroi += peso;
    const vaga = extras.indexOf(id);
    if (vaga >= 0) {
      const entrada = Math.min(Math.max(entradas[vaga] ?? 1, 0), 1);
      mistura.extras[vaga] = (mistura.extras[vaga] ?? 0) + peso * entrada;
      mistura.constelacao += peso * (1 - entrada);
    } else if (id === 'harness') mistura.harness += peso;
    else if (id === 'firjan') mistura.firjan += peso;
    else if (id === 'trajetoria') mistura.trajetoria += peso;
    else mistura.constelacao += peso;
  });
  const maximo = Math.max(quadro.ids.length - 1, 0);
  const posicao = Number.isFinite(quadro.posicao) ? Math.min(Math.max(quadro.posicao, 0), maximo) : 0;
  mistura.turbulencia = Math.sin(Math.PI * (posicao - Math.floor(posicao)));
  return mistura;
}
