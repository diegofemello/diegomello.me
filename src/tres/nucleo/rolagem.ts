/**
 * Posição contínua na rolagem, de 0 a n-1: no topo de cada seção vale o índice dela e, entre duas,
 * interpola pela distância. `alturaJanela` fica reservada para capítulos que precisem de antecipação.
 */
export function posicaoDaRolagem(topos: number[], rolagem: number, _alturaJanela: number): number {
  const ultimo = topos.length - 1;
  if (ultimo <= 0) return 0;
  const primeiro = topos[0] ?? 0;
  if (rolagem <= primeiro) return 0;
  for (let i = 0; i < ultimo; i++) {
    const inicio = topos[i] ?? 0;
    const fim = topos[i + 1] ?? inicio;
    if (rolagem < fim) return fim > inicio ? i + (rolagem - inicio) / (fim - inicio) : i;
  }
  return ultimo;
}

/** Peso de cada seção: `max(0, 1 - |posicao - k|)`, com a posição presa entre 0 e total-1. */
export function pesosDasSecoes(posicao: number, total: number): number[] {
  const preso = Number.isFinite(posicao) ? Math.min(Math.max(posicao, 0), Math.max(total - 1, 0)) : 0;
  return Array.from({ length: total }, (_, k) => Math.max(0, 1 - Math.abs(preso - k)));
}
