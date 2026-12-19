export const MAX_TENTATIVAS = 3;
const ESPERA_BASE_MS = 1000;
const PERMANENCIA_MINIMA_S = 0.15;
export const SUAVIDADE = 4.8;

export interface EstadoDeMontagem {
  falhas: number;
  proximaEm: number;
}

/** Desistiu depois de `MAX_TENTATIVAS` falhas. */
export function desistiu(estado: EstadoDeMontagem | undefined): boolean {
  return (estado?.falhas ?? 0) >= MAX_TENTATIVAS;
}

/** Pode montar agora: nunca falhou, ou a espera crescente já passou e ainda restam tentativas. */
export function podeTentar(estado: EstadoDeMontagem | undefined, agora: number): boolean {
  if (!estado) return true;
  return !desistiu(estado) && agora >= estado.proximaEm;
}

/** Registra uma falha; a espera até a próxima tentativa dobra a cada falha (1 s, 2 s, 4 s). */
export function registrarFalha(estado: EstadoDeMontagem | undefined, agora: number): EstadoDeMontagem {
  const falhas = (estado?.falhas ?? 0) + 1;
  return { falhas, proximaEm: agora + ESPERA_BASE_MS * 2 ** (falhas - 1) };
}

/** Aproxima `atual` de `alvo` de forma exponencial, independente da taxa de quadros. */
export function suavizar(atual: number, alvo: number, dt: number, taxa: number = SUAVIDADE): number {
  return atual + (alvo - atual) * (1 - Math.exp(-dt * taxa));
}

/**
 * Posição usada para decidir o que montar: a do alvo da rolagem (sem suavização) ou, durante um salto
 * por âncora, a do destino, para que as seções só atravessadas não montem.
 */
export function posicaoDeMontagem(posicaoDoAlvo: number, destinoDaAncora: number | null): number {
  return destinoDaAncora ?? posicaoDoAlvo;
}

/** Segundos seguidos com o peso do alvo acima de zero; peso zero zera a conta. */
export function acumularPermanencia(anterior: number, pesoDoAlvo: number, dt: number): number {
  return pesoDoAlvo > 0 ? anterior + dt : 0;
}

/** Monta o capítulo depois de ~0,15 s de peso do alvo acima de zero, antes de o peso suavizado ficar visível. */
export function permaneceuOBastante(permanencia: number): boolean {
  return permanencia >= PERMANENCIA_MINIMA_S;
}
