import * as THREE from 'three';
import type { ContextoDoQuadro } from '../nucleo/tipos';
import { MAXIMO_DE_MASCARAS } from './shaders';

const BLOCOS = '.cargo, .apresentacao, .provas, .texto > p, .extra, .ver-tudo';

/**
 * Uniforms da máscara de leitura, compartilhados por todos os materiais de partícula: retângulos (NDC) dos
 * blocos de texto corrido em tela, onde as partículas apagam para o texto seguir legível. Títulos ficam de fora.
 */
export const uniformsDaMascara = {
  uMascaras: { value: Array.from({ length: MAXIMO_DE_MASCARAS }, () => new THREE.Vector4()) },
  uTotalDeMascaras: { value: 0 },
  uAspecto: { value: 1 },
};

const intervalo = typeof document === 'undefined' ? null : document.createRange();
let chaveAnterior = '';

/** Caixa em px da janela, no formato de `DOMRect`. */
export interface Caixa {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const caixas: Caixa[] = [];

/** As caixas de leitura (px) medidas no último quadro, para os rótulos também ficarem fora delas. */
export function caixasDeLeitura(): readonly Caixa[] {
  return caixas;
}

function caixaDoTexto(bloco: Element): { esquerda: number; topo: number; direita: number; base: number } | null {
  if (!intervalo) return null;
  let caixa: { esquerda: number; topo: number; direita: number; base: number } | null = null;
  const textos = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT);
  for (let no = textos.nextNode(); no; no = textos.nextNode()) {
    if (!no.textContent?.trim()) continue;
    intervalo.selectNodeContents(no);
    for (const r of intervalo.getClientRects()) {
      if (r.width <= 0 || r.height <= 0) continue;
      caixa = caixa
        ? {
            esquerda: Math.min(caixa.esquerda, r.left),
            topo: Math.min(caixa.topo, r.top),
            direita: Math.max(caixa.direita, r.right),
            base: Math.max(caixa.base, r.bottom),
          }
        : { esquerda: r.left, topo: r.top, direita: r.right, base: r.bottom };
    }
  }
  return caixa;
}

/**
 * Mede o texto da seção lida e das vizinhas (só quando a rolagem ou a janela mudam). No celular o painel já é
 * opaco: nenhuma máscara.
 */
export function atualizarMascara(quadro: ContextoDoQuadro, celular: boolean): void {
  const largura = window.innerWidth;
  const altura = window.innerHeight;
  uniformsDaMascara.uAspecto.value = largura / altura;
  if (celular) {
    uniformsDaMascara.uTotalDeMascaras.value = 0;
    caixas.length = 0;
    chaveAnterior = '';
    return;
  }
  const chave = `${window.scrollY}|${largura}|${altura}|${quadro.indice}`;
  if (chave === chaveAnterior) return;
  chaveAnterior = chave;
  caixas.length = 0;
  let total = 0;
  for (let i = quadro.indice - 1; i <= quadro.indice + 1; i++) {
    const id = quadro.ids[i];
    const secao = id ? document.getElementById(id) : null;
    if (!secao) continue;
    for (const bloco of secao.querySelectorAll(BLOCOS)) {
      const destino = uniformsDaMascara.uMascaras.value[total];
      if (!destino) break;
      const caixa = caixaDoTexto(bloco);
      if (!caixa || caixa.base < 0 || caixa.topo > altura) continue;
      destino.set(
        (caixa.esquerda / largura) * 2 - 1,
        1 - (caixa.base / altura) * 2,
        (caixa.direita / largura) * 2 - 1,
        1 - (caixa.topo / altura) * 2,
      );
      caixas.push({ left: caixa.esquerda, top: caixa.topo, right: caixa.direita, bottom: caixa.base });
      total++;
    }
  }
  uniformsDaMascara.uTotalDeMascaras.value = total;
}
