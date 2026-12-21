import * as THREE from 'three';
import type { Vetor } from './formas';
import { soParaLeitor } from './oculto';

export type EstiloDoRotulo = 'no' | 'projeto' | 'marco';

/** Rótulo HTML projetado de um ponto 3D; `largura`/`altura` medidas na primeira vez que a fonte está pronta. */
export interface Rotulo {
  elemento: HTMLSpanElement;
  deslocamento: readonly [number, number];
  largura: number;
  altura: number;
  opacidade: string;
  transformacao: string;
}

const ARCHIVO = "'Archivo', system-ui, sans-serif";
const ESTILOS: Record<EstiloDoRotulo, Partial<CSSStyleDeclaration>> = {
  no: {
    font: '400 10.5px/1.2 var(--mono)',
    color: 'var(--ink-2)',
    textShadow: '0 0 2px #000, 0 0 5px #000, 0 0 10px #000, 0 0 16px #000',
  },
  projeto: {
    fontFamily: ARCHIVO,
    fontStretch: '112%',
    fontWeight: '700',
    fontSize: '13px',
    lineHeight: '1.2',
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: 'var(--ink)',
    textShadow: '0 0 12px #000, 0 0 3px #000',
  },
  marco: {
    fontFamily: ARCHIVO,
    fontStretch: '112%',
    fontWeight: '700',
    fontSize: '12px',
    lineHeight: '1.2',
    letterSpacing: '0.12em',
    textShadow: '0 0 10px #000, 0 0 3px #000',
  },
};

/**
 * Camada de rótulos sobre o palco e abaixo do texto da página: decorativa (`aria-hidden`, o texto real já está
 * na página) e sem receber ponteiro. Fica logo depois do canvas no `body`. A classe `rotulos-3d` a tira da impressão.
 */
export function criarCamadaDeRotulos(): HTMLDivElement {
  const camada = document.createElement('div');
  camada.className = 'rotulos-3d';
  camada.setAttribute('aria-hidden', 'true');
  Object.assign(camada.style, { position: 'fixed', inset: '0', zIndex: '0', pointerEvents: 'none', overflow: 'hidden' });
  document.body.appendChild(camada);
  return camada;
}

export function criarRotulo(
  camada: HTMLElement,
  texto: string,
  estilo: EstiloDoRotulo,
  deslocamento: readonly [number, number],
  cor?: string,
): Rotulo {
  const elemento = document.createElement('span');
  elemento.textContent = texto;
  Object.assign(elemento.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    whiteSpace: 'nowrap',
    opacity: '0',
    transition: 'opacity 0.35s',
    willChange: 'transform, opacity',
    ...ESTILOS[estilo],
  });
  if (cor) elemento.style.color = cor;
  camada.appendChild(elemento);
  return { elemento, deslocamento, largura: 0, altura: 0, opacidade: '0', transformacao: '' };
}

/** Âncora de duas linhas (título na cor do tom, subtítulo em `--ink-2`), como as do protótipo. */
export function criarAncora(
  camada: HTMLElement,
  titulo: string,
  subtitulo: string,
  cor: string,
  deslocamento: readonly [number, number],
): Rotulo {
  const rotulo = criarRotulo(camada, titulo, 'marco', deslocamento, cor);
  Object.assign(rotulo.elemento.style, { display: 'grid', gap: '1px', textTransform: 'uppercase' });
  const linha = document.createElement('span');
  linha.textContent = subtitulo;
  Object.assign(linha.style, {
    font: '400 11px/1.2 var(--mono)',
    letterSpacing: '0',
    textTransform: 'none',
    color: 'var(--ink-2)',
  });
  rotulo.elemento.appendChild(linha);
  return rotulo;
}

const ponto = new THREE.Vector3();

/** Projeta `p` (depois de `matriz`, se houver: o parallax) na janela (px); `ok` = na frente da câmera. */
export function projetar(
  p: Vetor,
  camera: THREE.Camera,
  saida: { x: number; y: number; ok: boolean },
  matriz?: THREE.Matrix4,
): void {
  ponto.set(p[0], p[1], p[2]);
  if (matriz) ponto.applyMatrix4(matriz);
  ponto.project(camera);
  saida.x = (ponto.x * 0.5 + 0.5) * window.innerWidth;
  saida.y = (-ponto.y * 0.5 + 0.5) * window.innerHeight;
  saida.ok = ponto.z > -1 && ponto.z < 1;
}

const intervalo = typeof document === 'undefined' ? null : document.createRange();
const emCache = new WeakMap<Element, { chave: string; retangulos: DOMRect[] }>();

/**
 * Retângulos justos das linhas de texto, mais as caixas de links, botões e itens de lista (com as bordas que os
 * separam) de uma seção, para os rótulos não cobrirem nem encostarem na leitura. O texto só para leitor de tela fica fora.
 * Guardados por posição de rolagem e tamanho da janela.
 */
export function retangulosDoTexto(secao: Element | null): DOMRect[] {
  if (!secao || !intervalo) return [];
  const chave = `${window.scrollY}|${window.innerWidth}|${window.innerHeight}`;
  const guardado = emCache.get(secao);
  if (guardado?.chave === chave) return guardado.retangulos;
  const retangulos: DOMRect[] = [];
  const textos = document.createTreeWalker(secao, NodeFilter.SHOW_TEXT);
  for (let no = textos.nextNode(); no; no = textos.nextNode()) {
    if (!no.textContent?.trim() || soParaLeitor(no.parentElement, secao)) continue;
    intervalo.selectNodeContents(no);
    for (const r of intervalo.getClientRects()) if (r.width > 1 && r.height > 1) retangulos.push(r);
  }
  for (const el of secao.querySelectorAll('a, button, li')) if (!soParaLeitor(el, secao)) retangulos.push(el.getBoundingClientRect());
  emCache.set(secao, { chave, retangulos });
  return retangulos;
}

/** Folga (px) entre o rótulo e a linha divisória da seção. */
export const FOLGA_DA_DIVISORIA = 7;

/** Topo do rótulo fora da linha divisória que passa em `divisoria`: se ela o riscaria, ele desce para logo abaixo dela. */
export function foraDaDivisoria(topo: number, altura: number, divisoria: number): number {
  const risca = divisoria > topo - FOLGA_DA_DIVISORIA && divisoria < topo + altura + FOLGA_DA_DIVISORIA;
  return risca ? divisoria + FOLGA_DA_DIVISORIA : topo;
}

export interface CaixaNaTela {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Folga mínima (px) entre o rótulo e qualquer texto ou borda; e entre o rótulo e a beira da janela. */
export const FOLGA_DO_TEXTO = 8;
export const FOLGA_DA_JANELA = 4;

/**
 * Menor folga (px) entre o retângulo com canto em (`esquerda`, `topo`) e as caixas de `texto`: por caixa, o maior
 * dos vãos horizontal e vertical (negativo se cobre); `Infinity` sem caixas. Encosta com folga `f` quando é `< f`.
 */
export function menorFolga(
  esquerda: number,
  topo: number,
  largura: number,
  altura: number,
  texto: readonly CaixaNaTela[],
): number {
  let menor = Infinity;
  for (const r of texto) {
    const vaoX = Math.max(r.left - (esquerda + largura), esquerda - r.right);
    const vaoY = Math.max(r.top - (topo + altura), topo - r.bottom);
    menor = Math.min(menor, Math.max(vaoX, vaoY));
  }
  return menor;
}

/**
 * Opacidade (texto CSS) do rótulo com canto em (`esquerda`, `topo`): '0' se cobrir ou encostar (folga de 8 px)
 * num retângulo de `texto`, se não couber inteiro na janela ou se `opacidade` for ~0.
 */
export function decidirRotulo(
  esquerda: number,
  topo: number,
  largura: number,
  altura: number,
  opacidade: number,
  texto: readonly CaixaNaTela[],
  janela: { largura: number; altura: number },
): string {
  const cobre = menorFolga(esquerda, topo, largura, altura, texto) < FOLGA_DO_TEXTO;
  const dentro =
    esquerda >= FOLGA_DA_JANELA &&
    esquerda + largura <= janela.largura - FOLGA_DA_JANELA &&
    topo >= FOLGA_DA_JANELA &&
    topo + altura <= janela.altura - FOLGA_DA_JANELA;
  return opacidade > 0.01 && dentro && !cobre ? opacidade.toFixed(2) : '0';
}

/** Obstáculos de um tipo e a folga (px) que a placa guarda deles. */
export interface GrupoDeObstaculos {
  caixas: readonly CaixaNaTela[];
  folga: number;
}

const livre = (c: CaixaNaTela, grupos: readonly GrupoDeObstaculos[]) =>
  grupos.every((g) => menorFolga(c.left, c.top, c.right - c.left, c.bottom - c.top, g.caixas) >= g.folga);

/**
 * Índice do candidato onde a placa pousa sem chegar perto de nenhum obstáculo (cada grupo com a sua folga): o
 * `preferido` se estiver livre (a placa não pula de posição quadro a quadro), senão o primeiro livre da lista (em
 * ordem de preferência); -1 se nenhum.
 */
export function primeiroLivre(candidatos: readonly CaixaNaTela[], grupos: readonly GrupoDeObstaculos[], preferido: number): number {
  const escolhido = candidatos[preferido];
  if (escolhido && livre(escolhido, grupos)) return preferido;
  return candidatos.findIndex((c) => livre(c, grupos));
}

/**
 * Mostra (`opacidade` > 0) ou esconde o rótulo em (x, y), sem cobrir o texto; só toca o estilo que mudou. Some em
 * 0,1 s (a câmera ainda andando não o arrasta aceso sobre a leitura) e aparece em 0,35 s.
 */
export function posicionar(rotulo: Rotulo, x: number, y: number, opacidade: number, texto: readonly CaixaNaTela[]): void {
  if (rotulo.largura === 0 && opacidade > 0) {
    rotulo.largura = rotulo.elemento.offsetWidth;
    rotulo.altura = rotulo.elemento.offsetHeight;
  }
  const esquerda = x + rotulo.deslocamento[0];
  const topo = y + rotulo.deslocamento[1];
  const janela = { largura: window.innerWidth, altura: window.innerHeight };
  const valor = decidirRotulo(esquerda, topo, rotulo.largura, rotulo.altura, opacidade, texto, janela);
  if (valor !== rotulo.opacidade) {
    const duracao = valor === '0' ? '0.1s' : '0.35s';
    if (rotulo.elemento.style.transitionDuration !== duracao) rotulo.elemento.style.transitionDuration = duracao;
    rotulo.opacidade = valor;
    rotulo.elemento.style.opacity = valor;
  }
  if (rotulo.largura === 0) return;
  const transformacao = `translate(${esquerda.toFixed(1)}px, ${topo.toFixed(1)}px)`;
  if (transformacao !== rotulo.transformacao) {
    rotulo.transformacao = transformacao;
    rotulo.elemento.style.transform = transformacao;
  }
}
