import * as THREE from 'three';
import type { CapituloId } from '../../conteudo/ids';
import type { VisaoDaCamera } from './tipos';

export interface Enquadre {
  deslocamento: readonly [number, number];
  zoom: number;
}

/**
 * Fonte única do enquadramento no desktop (o texto fica à esquerda; o assunto, à direita ou embaixo). Vale quando
 * a visão do capítulo não traz `deslocamento`/`zoom` e para a seção sem cena.
 */
export const ENQUADRAMENTO_DESKTOP: Readonly<Record<CapituloId, Enquadre>> = {
  abertura: { deslocamento: [0.19, 0.18], zoom: 0.9 },
  bit: { deslocamento: [0.244, -0.02], zoom: 2.6 },
  harness: { deslocamento: [0.22, 0], zoom: 1 },
  firjan: { deslocamento: [0.227, 0.02], zoom: 1 },
  numeros: { deslocamento: [-0.025, -0.17], zoom: 0.9 },
  trajetoria: { deslocamento: [0, -0.23], zoom: 1 },
  mergulho: { deslocamento: [0, 0], zoom: 1 },
  sala: { deslocamento: [0.226, 0.02], zoom: 0.71 },
  contato: { deslocamento: [0.12, 0.1], zoom: 1 },
};

/** No celular o enquadramento acima do painel é do núcleo: nenhum deslocamento e zoom 1. */
export const ENQUADRAMENTO_CELULAR: Enquadre = { deslocamento: [0, 0], zoom: 1 };

export interface ParcelaDaVisao {
  peso: number;
  visao: VisaoDaCamera | null;
  padrao: Enquadre;
}

export interface VisaoMedia {
  posicao: THREE.Vector3;
  alvo: THREE.Vector3;
  zoom: number;
  deslocamento: [number, number];
}

/**
 * Para a seção `k` sem cena: o índice da cena montada que lhe empresta a câmera, a mais próxima antes dela (pedida
 * com `fracao` 1) ou, sem nenhuma antes, a mais próxima depois (`fracao` 0); -1 se não há nenhuma. Emprestada, a
 * câmera entra na média pelo peso da seção, sem depender do quadro anterior: o cruzamento é contínuo e não desliza.
 */
export function cenaQueEmpresta(k: number, total: number, montada: (j: number) => boolean): number {
  for (let j = k - 1; j >= 0; j--) if (montada(j)) return j;
  for (let j = k + 1; j < total; j++) if (montada(j)) return j;
  return -1;
}

/**
 * Visão que a seção sem cena pega emprestada da cena `doadora`: inteira, com posição, alvo, zoom e deslocamento
 * efetivos da doadora (os da visão dela ou, na falta, o `padraoDaDoadora`: o `ENQUADRAMENTO_DESKTOP` do id dela,
 * ou o `ENQUADRAMENTO_CELULAR`), nunca o padrão da seção que pega. Grava em `saida` e a devolve.
 */
export function visaoEmprestada(doadora: Readonly<VisaoDaCamera>, padraoDaDoadora: Enquadre, saida: VisaoMedia): VisaoMedia {
  saida.posicao.copy(doadora.posicao);
  saida.alvo.copy(doadora.alvo);
  saida.zoom = doadora.zoom ?? padraoDaDoadora.zoom;
  const deslocamento = doadora.deslocamento ?? padraoDaDoadora.deslocamento;
  saida.deslocamento[0] = deslocamento[0];
  saida.deslocamento[1] = deslocamento[1];
  return saida;
}

const somaPosicao = new THREE.Vector3();
const somaAlvo = new THREE.Vector3();

/**
 * Média ponderada das visões das seções. A seção sem cena recebe do núcleo a visão emprestada inteira
 * (`cenaQueEmpresta` e `visaoEmprestada`); sem nenhuma cena montada (`visao` null), entra com a câmera, o alvo e o
 * zoom do quadro `anterior` e o deslocamento padrão dela. Sem peso nenhum, fica a anterior. `saida` pode ser o
 * próprio `anterior`.
 */
export function mediaDasVisoes(parcelas: readonly ParcelaDaVisao[], anterior: Readonly<VisaoMedia>, saida: VisaoMedia): void {
  somaPosicao.set(0, 0, 0);
  somaAlvo.set(0, 0, 0);
  let soma = 0;
  let zoom = 0;
  let dx = 0;
  let dy = 0;
  for (const { peso, visao, padrao } of parcelas) {
    if (peso <= 0) continue;
    const desloc = visao?.deslocamento ?? padrao.deslocamento;
    dx += desloc[0] * peso;
    dy += desloc[1] * peso;
    somaPosicao.addScaledVector(visao ? visao.posicao : anterior.posicao, peso);
    somaAlvo.addScaledVector(visao ? visao.alvo : anterior.alvo, peso);
    zoom += (visao ? (visao.zoom ?? padrao.zoom) : anterior.zoom) * peso;
    soma += peso;
  }
  if (soma <= 0) {
    saida.posicao.copy(anterior.posicao);
    saida.alvo.copy(anterior.alvo);
    saida.zoom = anterior.zoom;
    saida.deslocamento[0] = anterior.deslocamento[0];
    saida.deslocamento[1] = anterior.deslocamento[1];
    return;
  }
  saida.posicao.copy(somaPosicao).divideScalar(soma);
  saida.alvo.copy(somaAlvo).divideScalar(soma);
  saida.zoom = zoom / soma;
  saida.deslocamento[0] = dx / soma;
  saida.deslocamento[1] = dy / soma;
}
