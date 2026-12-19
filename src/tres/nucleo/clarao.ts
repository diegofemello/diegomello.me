const LARGURA_DO_CLARAO = 0.2;

/**
 * Força (0 a 1) do clarão que cobre a troca do mergulho para a sala: triangular em torno do ponto médio da troca
 * (`indiceDoMergulho + 0,5`, onde a sala passa a dominar o quadro), de 0,2 de posição para cada lado, como o
 * `1 - |s - 7,5| * 5` do protótipo. Fora da troca, ou com posição ou índice inválidos, é zero.
 */
export function forcaDoClarao(posicao: number, indiceDoMergulho: number): number {
  if (!Number.isFinite(posicao) || indiceDoMergulho < 0) return 0;
  return Math.max(0, 1 - Math.abs(posicao - (indiceDoMergulho + 0.5)) / LARGURA_DO_CLARAO);
}
