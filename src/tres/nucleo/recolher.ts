import { CAPITULOS_3D } from '../../conteudo/ids';

export interface MedidaDoRecolhimento {
  rolagem: number;
  topoAntes: number;
  topoDepois: number;
  alturaDepois: number;
  janela: number;
}

/**
 * Nova rolagem depois que as seções altas do 3D encolhem: mantém a distância do leitor ao topo da seção-âncora,
 * presa ao que sobrou dela (no máximo `alturaDepois - janela`), para que o trecho visto continue o mesmo.
 */
export function rolagemAposRecolher(medida: MedidaDoRecolhimento): number {
  const distancia = medida.rolagem - medida.topoAntes;
  const alcance = Math.max(0, medida.alturaDepois - medida.janela);
  return Math.max(0, medida.topoDepois + Math.min(distancia, alcance));
}

/**
 * Grava `data-nivel='estatico'` (as seções altas do 3D voltam à altura do HTML) e compensa a rolagem pela seção
 * que ocupava o centro da janela. Não toca em `data-tres` nem em `data-painel`: o layout dos painéis não reflui.
 */
export function recolherParaEstatico(raiz: HTMLElement): void {
  const ancora = CAPITULOS_3D.flatMap((id) => {
    const elemento = document.getElementById(id);
    if (!elemento) return [];
    const caixa = elemento.getBoundingClientRect();
    const centro = window.innerHeight / 2;
    return caixa.top <= centro && caixa.bottom > centro ? [{ elemento, topoAntes: caixa.top + window.scrollY }] : [];
  })[0];
  const rolagem = window.scrollY;
  raiz.dataset.nivel = 'estatico';
  if (!ancora) return;
  const caixa = ancora.elemento.getBoundingClientRect();
  const destino = rolagemAposRecolher({
    rolagem,
    topoAntes: ancora.topoAntes,
    topoDepois: caixa.top + window.scrollY,
    alturaDepois: caixa.height,
    janela: window.innerHeight,
  });
  if (Math.abs(destino - window.scrollY) >= 1) window.scrollTo({ top: destino, behavior: 'instant' });
}
