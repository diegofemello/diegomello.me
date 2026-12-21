import type { CapituloId } from '../../conteudo/ids';
import { suavizarDegrau } from './rolagem';

/** Largura máxima (inclusive) do layout de celular. O CSS da home usa o mesmo número no `@media`. */
export const LARGURA_MAXIMA_DO_CELULAR = 760;
export const BARRA_DO_TOPO = 56;

export const ehCelular = (largura: number) => largura <= LARGURA_MAXIMA_DO_CELULAR;

/** Mesma consulta do `@media` do CSS: o JS decide celular por ela, nunca por `innerWidth`. */
export const consultaDoCelular = () => window.matchMedia(`(max-width: ${LARGURA_MAXIMA_DO_CELULAR}px)`);

/**
 * Quanto o palco encolhe para caber acima do painel, por capítulo (1 = encolhe tudo; menor = mantém mais do zoom).
 * É peso, não zoom de câmera: a visão do capítulo pode trazer o próprio zoom (o `ZOOM_NO_CELULAR` do bit), e o
 * zoom final é o dela × `1/(1+(ampliação-1)·Σ pesoDaSeção·este)` (`enquadramentoNoCelular`).
 */
export const ZOOM_DO_ENQUADRAMENTO: Record<CapituloId, number> = {
  abertura: 1,
  bit: 0.4,
  harness: 1,
  firjan: 0.3,
  numeros: 0.42,
  trajetoria: 0.5,
  mergulho: 1,
  sala: 0.7,
  contato: 1,
};

/**
 * Presença do painel (0 a 1) pela fração da seção sob o meio da janela: entra em 3% a 12% e sai em 52% a 61%.
 * Na abertura o painel espera o título esmaecer (entra em 30% a 40%).
 */
export function visibilidadeDoPainel(fracao: number, abertura: boolean): number {
  const entrada = abertura ? suavizarDegrau(0.3, 0.4, fracao) : suavizarDegrau(0.03, 0.12, fracao);
  return entrada * (1 - suavizarDegrau(0.52, 0.61, fracao));
}

export interface EntradaDoEnquadramento {
  alturaJanela: number;
  /** Topo do espaço ocupado (painel ou título), já suavizado, em px da janela. */
  topoDoPainel: number;
  barra: number;
  pesos: readonly number[];
  zooms: readonly number[];
}

/**
 * Enquadra o palco entre a barra do topo e o painel: `sy` (fração da janela) leva o centro do palco ao meio do
 * espaço livre e `zoom` encolhe a cena para caber, atenuado pelo peso `zooms` de cada capítulo.
 */
export function enquadramentoNoCelular(entrada: EntradaDoEnquadramento): { sy: number; zoom: number } {
  const { alturaJanela, topoDoPainel, barra, pesos, zooms } = entrada;
  const altura = Math.max(1, topoDoPainel - barra);
  const centro = (barra + topoDoPainel) / 2;
  const ampliacao = Math.max(1, Math.min(2.3, ((alturaJanela - barra) * 0.96) / altura));
  const peso = pesos.reduce((soma, p, k) => soma + (zooms[k] ?? 1) * p, 0);
  return { sy: (alturaJanela / 2 - centro) / alturaJanela, zoom: 1 / (1 + (ampliacao - 1) * peso) };
}

export interface EntradaDoTopoDoPalco {
  alturaJanela: number;
  paineis: readonly { visibilidade: number; altura: number }[];
  titulo: { opacidade: number; topo: number } | null;
  contato: { topo: number } | null;
}

/** Topo do espaço ocupado por painéis, título da abertura ou contato; o palco fica acima dele. */
export function topoDoPalco(entrada: EntradaDoTopoDoPalco): number {
  const { alturaJanela, paineis, titulo, contato } = entrada;
  let fundo = alturaJanela;
  for (const painel of paineis) fundo -= painel.visibilidade * painel.altura;
  if (titulo && titulo.opacidade > 0) {
    fundo = Math.min(fundo, alturaJanela - titulo.opacidade * (alturaJanela - titulo.topo + 16));
  }
  if (contato && contato.topo < alturaJanela) {
    fundo = Math.min(fundo, Math.max(contato.topo - 18, alturaJanela * 0.42));
  }
  return fundo;
}

/** Rolagem em que a fração `fracao` da seção fica sob o meio da janela (revela o painel de um foco por teclado). */
export function rolagemParaLeitura(topo: number, altura: number, alturaJanela: number, fracao: number): number {
  return Math.max(0, topo + fracao * altura - alturaJanela / 2);
}
