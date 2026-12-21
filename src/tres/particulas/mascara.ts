import type { ContextoDoQuadro, VeuDeLeitura } from '../nucleo/tipos';
import { soParaLeitor } from './oculto';

const BLOCOS = '.cargo, .apresentacao, .provas, .texto > p, .extra, .ver-tudo';
const CABECALHO = 'body > header a';

/** Caixa em px da janela, no formato de `DOMRect`. */
export interface Caixa {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Caixa em px da janela para NDC `[x0, y0, x1, y1]` (y cresce para cima). */
export function paraNdc(caixa: Caixa, largura: number, altura: number): [number, number, number, number] {
  return [
    (caixa.left / largura) * 2 - 1,
    1 - (caixa.bottom / altura) * 2,
    (caixa.right / largura) * 2 - 1,
    1 - (caixa.top / altura) * 2,
  ];
}

const intervalo = typeof document === 'undefined' ? null : document.createRange();
let chaveAnterior = '';
const caixas: Caixa[] = [];

/** As caixas de leitura (px) medidas no último quadro, para os rótulos também ficarem fora delas. */
export function caixasDeLeitura(): readonly Caixa[] {
  return caixas;
}

function caixaDoTexto(bloco: Element): Caixa | null {
  if (!intervalo) return null;
  let caixa: Caixa | null = null;
  const textos = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT);
  for (let no = textos.nextNode(); no; no = textos.nextNode()) {
    if (!no.textContent?.trim() || soParaLeitor(no.parentElement, bloco)) continue;
    intervalo.selectNodeContents(no);
    for (const r of intervalo.getClientRects()) {
      if (r.width <= 0 || r.height <= 0) continue;
      caixa = caixa
        ? {
            left: Math.min(caixa.left, r.left),
            top: Math.min(caixa.top, r.top),
            right: Math.max(caixa.right, r.right),
            bottom: Math.max(caixa.bottom, r.bottom),
          }
        : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
  }
  return caixa;
}

/**
 * Mede o texto corrido da seção lida e das vizinhas, mais os links do cabeçalho, e grava as caixas no `veu`
 * (só quando a rolagem ou a janela mudam). Títulos ficam de fora. No celular o painel e o cabeçalho já são opacos: só
 * entram os blocos fora de `.painel` (as seções que leem direto sobre o 3D, como o mergulho).
 */
export function atualizarMascara(veu: VeuDeLeitura, quadro: ContextoDoQuadro, celular: boolean): void {
  const largura = window.innerWidth;
  const altura = window.innerHeight;
  veu.uAspecto.value = largura / altura;
  const chave = `${window.scrollY}|${largura}|${altura}|${quadro.indice}|${celular}`;
  if (chave === chaveAnterior) return;
  chaveAnterior = chave;
  caixas.length = 0;
  const blocos: Element[] = celular ? [] : [...document.querySelectorAll(CABECALHO)];
  for (let i = quadro.indice - 1; i <= quadro.indice + 1; i++) {
    const id = quadro.ids[i];
    const secao = id ? document.getElementById(id) : null;
    if (!secao) continue;
    for (const bloco of secao.querySelectorAll(BLOCOS)) {
      if (!celular || !bloco.closest('.painel')) blocos.push(bloco);
    }
  }
  let total = 0;
  for (const bloco of blocos) {
    const destino = veu.uMascaras.value[total];
    if (!destino) break;
    const caixa = caixaDoTexto(bloco);
    if (!caixa || caixa.bottom < 0 || caixa.top > altura) continue;
    destino.fromArray(paraNdc(caixa, largura, altura));
    caixas.push(caixa);
    total++;
  }
  veu.uTotalDeMascaras.value = total;
}
