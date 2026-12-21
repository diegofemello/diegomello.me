import type { CapituloId, Idioma } from './ids';

/**
 * Capítulos cuja cena 3D traz texto (rótulos, placas, meses) que muda com o idioma: ganham uma imagem estática por
 * idioma. Os demais (trajetória só com anos, mergulho, sala) têm um arquivo só.
 */
export const ESTATICO_POR_IDIOMA: readonly CapituloId[] = ['abertura', 'bit', 'harness', 'firjan', 'numeros'];

export type TamanhoEstatico = 'desktop' | 'celular';

/** Largura e altura, em px, de cada imagem do nível estático: a caixa do `<img>` nasce com a proporção real (CLS 0). */
export const DIMENSOES: Record<string, readonly [number, number]> = {
  'abertura-desktop': [1400, 1050],
  'abertura-celular': [780, 1000],
  'bit-desktop': [1400, 1052],
  'bit-celular': [680, 560],
  'harness-desktop': [1400, 688],
  'harness-celular': [600, 780],
  'firjan-desktop': [1400, 1055],
  'firjan-celular': [620, 600],
  'numeros-desktop': [1400, 486],
  'numeros-celular': [780, 271],
  'trajetoria-desktop': [1400, 416],
  'trajetoria-celular': [780, 232],
  'mergulho-desktop': [1400, 1400],
  'mergulho-celular': [780, 780],
  'sala-desktop': [1400, 1055],
  'sala-celular': [780, 588],
};

export function dimensoesDoEstatico(id: CapituloId, tamanho: TamanhoEstatico): readonly [number, number] {
  return DIMENSOES[`${id}-${tamanho}`] ?? [1000, 1000];
}

/** Caminho público da imagem do nível estático: `<id>-<tamanho>[-<idioma>].webp`. */
export function caminhoDoEstatico(id: CapituloId, tamanho: TamanhoEstatico, idioma: Idioma): string {
  const sufixo = ESTATICO_POR_IDIOMA.includes(id) ? `-${idioma}` : '';
  return `/estaticos/${id}-${tamanho}${sufixo}.webp`;
}
