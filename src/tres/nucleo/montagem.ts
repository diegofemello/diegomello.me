export const MAX_TENTATIVAS = 3;
const ESPERA_BASE_MS = 1000;
const PERMANENCIA_MINIMA_S = 0.5;
const PESO_DE_PERMANENCIA = 0.5;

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

/** Segundos seguidos com o capítulo dominante (peso a partir de 0,5); sair dele zera a conta. */
export function acumularPermanencia(anterior: number, peso: number, dt: number): number {
  return peso >= PESO_DE_PERMANENCIA ? anterior + dt : 0;
}

/** Um capítulo só é montado depois de a rolagem parar nele; atravessá-lo (âncora) não o monta. */
export function permaneceuOBastante(permanencia: number): boolean {
  return permanencia >= PERMANENCIA_MINIMA_S;
}
