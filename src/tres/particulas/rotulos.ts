import * as THREE from 'three';
import type { Vetor } from './formas';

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
  no: { font: '400 10.5px/1.2 var(--mono)', color: 'var(--ink-2)', textShadow: '0 0 8px #000' },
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
 * na página) e sem receber ponteiro. Fica logo depois do canvas no `body`.
 */
export function criarCamadaDeRotulos(): HTMLDivElement {
  const camada = document.createElement('div');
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

const ponto = new THREE.Vector3();

/** Projeta `p` na janela (px); `ok` = na frente da câmera. */
export function projetar(p: Vetor, camera: THREE.Camera, saida: { x: number; y: number; ok: boolean }): void {
  ponto.set(p[0], p[1], p[2]).project(camera);
  saida.x = (ponto.x * 0.5 + 0.5) * window.innerWidth;
  saida.y = (-ponto.y * 0.5 + 0.5) * window.innerHeight;
  saida.ok = ponto.z > -1 && ponto.z < 1;
}

const intervalo = typeof document === 'undefined' ? null : document.createRange();
const emCache = new WeakMap<Element, { chave: string; retangulos: DOMRect[] }>();

/**
 * Retângulos justos das linhas de texto e dos botões de uma seção, para os rótulos não cobrirem a leitura.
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
    if (!no.textContent?.trim()) continue;
    intervalo.selectNodeContents(no);
    for (const r of intervalo.getClientRects()) if (r.width > 0 && r.height > 0) retangulos.push(r);
  }
  for (const el of secao.querySelectorAll('a, button')) retangulos.push(el.getBoundingClientRect());
  emCache.set(secao, { chave, retangulos });
  return retangulos;
}

/** Mostra (`opacidade` > 0) ou esconde o rótulo em (x, y), sem cobrir o texto; só toca o estilo que mudou. */
export function posicionar(
  rotulo: Rotulo,
  x: number,
  y: number,
  opacidade: number,
  texto: readonly { left: number; top: number; right: number; bottom: number }[],
): void {
  if (rotulo.largura === 0 && opacidade > 0) {
    rotulo.largura = rotulo.elemento.offsetWidth;
    rotulo.altura = rotulo.elemento.offsetHeight;
  }
  const esquerda = x + rotulo.deslocamento[0];
  const topo = y + rotulo.deslocamento[1];
  const folga = 8;
  const cobre = texto.some(
    (r) =>
      esquerda < r.right + folga &&
      esquerda + rotulo.largura > r.left - folga &&
      topo < r.bottom + folga &&
      topo + rotulo.altura > r.top - folga,
  );
  const dentro =
    esquerda >= 4 && esquerda + rotulo.largura <= window.innerWidth - 4 && topo > 0 && topo + rotulo.altura < window.innerHeight;
  const valor = opacidade > 0.01 && dentro && !cobre ? opacidade.toFixed(2) : '0';
  if (valor !== rotulo.opacidade) {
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
