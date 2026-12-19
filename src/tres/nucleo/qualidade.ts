import type { Nivel, SinaisDoAparelho } from './tipos';

export const AMOSTRAS_PARA_AJUSTAR = 90;
export const FPS_MINIMO = 27;

/**
 * Nível inicial a partir dos sinais do aparelho. Sem WebGL, com movimento reduzido ou economia de dados: só o HTML.
 * Poucos núcleos (2 ou menos) ou memória de 2 GB ou menos: sem bloom.
 */
export function escolherNivel(sinais: SinaisDoAparelho): Nivel {
  if (!sinais.webgl || sinais.reduzirMovimento || sinais.economizarDados) return 'estatico';
  if (sinais.memoriaGb !== null && sinais.memoriaGb <= 2) return 'medio';
  if (sinais.nucleos !== null && sinais.nucleos <= 2) return 'medio';
  return 'alto';
}

function mediana(valores: number[]): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  const central = ordenados[meio] ?? 0;
  if (ordenados.length % 2 === 1) return central;
  return ((ordenados[meio - 1] ?? central) + central) / 2;
}

/** Rebaixa um nível quando a mediana das últimas 90 amostras de fps cai abaixo de 27. Nunca sobe. */
export function ajustarPorQuadros(nivel: Nivel, amostrasFps: number[]): Nivel {
  if (nivel === 'estatico' || amostrasFps.length < AMOSTRAS_PARA_AJUSTAR) return nivel;
  if (mediana(amostrasFps.slice(-AMOSTRAS_PARA_AJUSTAR)) >= FPS_MINIMO) return nivel;
  return nivel === 'alto' ? 'medio' : 'estatico';
}
