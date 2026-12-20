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

/**
 * Peso de montagem de cada seção, gravado em `saida` (mesmo tamanho de `pesosDoAlvo`) e devolvido: o peso do alvo
 * da seção com cena registrada e, para a seção sem cena (`registrada(k)` falso), o peso dela vai para a registrada
 * mais próxima ANTES, a que a rolagem montaria ao passar e que lhe empresta a câmera. Assim o salto por âncora até
 * uma seção sem cena monta a mesma doadora da rolagem. Sem registrada antes, o peso não vai para nenhuma.
 */
export function pesosDeMontagem(pesosDoAlvo: readonly number[], registrada: (k: number) => boolean, saida: number[]): number[] {
  for (let k = 0; k < pesosDoAlvo.length; k++) saida[k] = 0;
  for (let k = 0; k < pesosDoAlvo.length; k++) {
    const peso = pesosDoAlvo[k] ?? 0;
    if (peso <= 0) continue;
    let j = k;
    while (j >= 0 && !registrada(j)) j--;
    if (j >= 0) saida[j] = Math.max(saida[j] ?? 0, peso);
  }
  return saida;
}

const PESO_PARA_PREPARAR = 0.98;

/**
 * Prepara a seção `k` (baixa o que pesa, sem montar) a `antecedencia` capítulos de distância (1 por padrão): o alvo já
 * chegou à janela das `antecedencia` seções anteriores (a soma dos pesos delas passa de 0,98, o fim da transição que traz
 * a primeira), ou o peso de montagem de `k` é maior que zero (um salto que a monta).
 */
export function devePreparar(k: number, pesosDoAlvo: readonly number[], pesosDaMontagem: readonly number[], antecedencia = 1): boolean {
  let naJanela = 0;
  for (let j = Math.max(0, k - antecedencia); j < k; j++) naJanela += pesosDoAlvo[j] ?? 0;
  return naJanela >= PESO_PARA_PREPARAR || (pesosDaMontagem[k] ?? 0) > 0;
}

/** Segundos seguidos com o peso do alvo acima de zero; peso zero zera a conta. */
export function acumularPermanencia(anterior: number, pesoDoAlvo: number, dt: number): number {
  return pesoDoAlvo > 0 ? anterior + dt : 0;
}

/** Monta o capítulo depois de ~0,15 s de peso do alvo acima de zero, antes de o peso suavizado ficar visível. */
export function permaneceuOBastante(permanencia: number): boolean {
  return permanencia >= PERMANENCIA_MINIMA_S;
}
