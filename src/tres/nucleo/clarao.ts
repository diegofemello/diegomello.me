import { suavizarDegrau } from './rolagem';

const LARGURA_DO_CLARAO = 0.2;
/** Clarão mínimo sob o corte do mergulho para a sala. */
const CLARAO_DO_CORTE = 0.85;
/** Meia janela (em posição) do corte, centrada no clarão pleno: nela o clarão fica em `CLARAO_DO_CORTE` ou mais. */
const MEIA_JANELA_DO_CORTE = LARGURA_DO_CLARAO * (1 - CLARAO_DO_CORTE);

/**
 * Força (0 a 1) do clarão que cobre a troca do mergulho para a sala: triangular em torno do ponto médio da troca
 * (`indiceDoMergulho + 0,5`, onde a sala passa a dominar o quadro), de 0,2 de posição para cada lado, como o
 * `1 - |s - 7,5| * 5` do protótipo. Fora da troca, ou com posição ou índice inválidos, é zero.
 */
export function forcaDoClarao(posicao: number, indiceDoMergulho: number): number {
  if (!Number.isFinite(posicao) || indiceDoMergulho < 0) return 0;
  return Math.max(0, 1 - Math.abs(posicao - (indiceDoMergulho + 0.5)) / LARGURA_DO_CLARAO);
}

/**
 * Pesos de visão e de cena (câmera, enquadramento, presença de cada cena), gravados em `saida` e devolvidos: os de
 * `pesosDasSecoes`, menos no par `corte` → `corte + 1` (o mergulho e a sala), que troca num degrau suave estreito em
 * torno de `corte + 0,5`, onde o clarão está em 0,85 ou mais. Antes do degrau a visão é toda da seção `corte` (a
 * câmera segue centrada no Rio, a sala invisível); depois, toda da seguinte. `corte` fora da página: só os lineares.
 * A montagem continua a ler os pesos do alvo, lineares.
 */
export function pesosDeVisao(posicao: number, total: number, corte: number, saida: number[]): number[] {
  const preso = Number.isFinite(posicao) ? Math.min(Math.max(posicao, 0), Math.max(total - 1, 0)) : 0;
  for (let k = 0; k < total; k++) saida[k] = Math.max(0, 1 - Math.abs(preso - k));
  if (corte < 0 || corte + 1 >= total || preso < corte || preso > corte + 1) return saida;
  const depois = suavizarDegrau(corte + 0.5 - MEIA_JANELA_DO_CORTE, corte + 0.5 + MEIA_JANELA_DO_CORTE, preso);
  saida[corte] = 1 - depois;
  saida[corte + 1] = depois;
  return saida;
}
