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

export interface MedidaDaSecao {
  rolagem: number;
  topoAntes: number;
  alturaAntes: number;
  topoDepois: number;
  alturaDepois: number;
  janela: number;
}

/**
 * Nova rolagem quando UMA seção encolhe (as outras ficam como estão): seção inteira acima do centro da janela, a
 * rolagem desce o que ela perdeu; abaixo do centro, não muda; sob o centro, vale a regra de `rolagemAposRecolher`.
 */
export function rolagemAposEncolher(medida: MedidaDaSecao): number {
  const centro = medida.rolagem + medida.janela / 2;
  if (centro < medida.topoAntes) return medida.rolagem;
  if (centro >= medida.topoAntes + medida.alturaAntes) {
    return Math.max(0, medida.rolagem - (medida.alturaAntes - medida.alturaDepois));
  }
  return rolagemAposRecolher(medida);
}

/**
 * Recolhe só a seção `id` (grava `data-recolhido`, que desliga a altura de 3D dela no CSS) quando o capítulo
 * desistiu de montar, sem derrubar o 3D das outras, e compensa a rolagem pela regra de `rolagemAposEncolher`.
 */
export function recolherSecao(id: string): void {
  const elemento = document.getElementById(id);
  if (!elemento || elemento.dataset.recolhido !== undefined) return;
  const antes = elemento.getBoundingClientRect();
  const rolagem = window.scrollY;
  elemento.dataset.recolhido = '';
  const depois = elemento.getBoundingClientRect();
  const destino = rolagemAposEncolher({
    rolagem,
    topoAntes: antes.top + rolagem,
    alturaAntes: antes.height,
    topoDepois: depois.top + rolagem,
    alturaDepois: depois.height,
    janela: window.innerHeight,
  });
  if (Math.abs(destino - window.scrollY) >= 1) window.scrollTo({ top: destino, behavior: 'instant' });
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
