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

export interface MedidaDaAncora {
  rolagem: number;
  topoAntes: number;
  topoDepois: number;
  janela: number;
  alturaDocumento: number;
}

/**
 * Nova rolagem que devolve o texto-âncora ao mesmo ponto da janela depois da mudança de layout. `topoAntes` e
 * `topoDepois` são os topos do elemento na janela, medidos antes e depois, com a rolagem de `rolagem`.
 */
export function rolagemAposAncorar(medida: MedidaDaAncora): number {
  const maximo = Math.max(0, medida.alturaDocumento - medida.janela);
  return Math.min(maximo, Math.max(0, medida.rolagem + medida.topoDepois - medida.topoAntes));
}

function fixarTexto(texto: { elemento: HTMLElement; topo: number }): boolean {
  const depois = texto.elemento.getBoundingClientRect();
  if (depois.height === 0) return false;
  const destino = rolagemAposAncorar({
    rolagem: window.scrollY,
    topoAntes: texto.topo,
    topoDepois: depois.top,
    janela: window.innerHeight,
    alturaDocumento: document.documentElement.scrollHeight,
  });
  if (Math.abs(destino - window.scrollY) >= 1) window.scrollTo({ top: destino, behavior: 'instant' });
  return true;
}

const TEXTOS_DA_ANCORA = 'main :is(h1, h2, p, li):not(.leitura, .leitura *)';

function textoSobOCentro(): { elemento: HTMLElement; topo: number } | null {
  const centro = window.innerHeight / 2;
  let melhor: { elemento: HTMLElement; topo: number } | null = null;
  let distancia = Infinity;
  for (const elemento of document.querySelectorAll<HTMLElement>(TEXTOS_DA_ANCORA)) {
    const caixa = elemento.getBoundingClientRect();
    if (caixa.height === 0 || caixa.top < 0 || caixa.bottom > window.innerHeight) continue;
    const longe = Math.abs(caixa.top + caixa.height / 2 - centro);
    if (longe < distancia) {
      distancia = longe;
      melhor = { elemento, topo: caixa.top };
    }
  }
  return melhor;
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
 * Grava `data-nivel='estatico'` (as seções altas do 3D voltam à altura do HTML) e compensa a rolagem pelo texto
 * que ficava sob o centro da janela (`rolagemAposAncorar`), ou pela seção se não houver texto inteiro à vista. A troca
 * de 3D para HTML acontece com o `main` transparente por um quadro e volta num fade de 180 ms, sem salto visível e
 * sem layout shift. Não toca em `data-tres` nem em `data-painel`: o layout dos painéis não reflui.
 */
export function recolherParaEstatico(raiz: HTMLElement): void {
  const principal = document.querySelector<HTMLElement>('main');
  if (!principal || principal.style.opacity !== '') {
    aplicarRecolhimento(raiz);
    return;
  }
  principal.style.transition = 'none';
  principal.style.opacity = '0';
  aplicarRecolhimento(raiz);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (principal.style.opacity !== '0') return;
      principal.style.transition = 'opacity 180ms ease-out';
      principal.style.opacity = '';
      window.setTimeout(() => {
        principal.style.transition = '';
      }, 220);
    }),
  );
}

function aplicarRecolhimento(raiz: HTMLElement): void {
  const ancora = CAPITULOS_3D.flatMap((id) => {
    const elemento = document.getElementById(id);
    if (!elemento) return [];
    const caixa = elemento.getBoundingClientRect();
    const centro = window.innerHeight / 2;
    return caixa.top <= centro && caixa.bottom > centro ? [{ elemento, topoAntes: caixa.top + window.scrollY }] : [];
  })[0];
  const rolagem = window.scrollY;
  const texto = textoSobOCentro();
  raiz.dataset.nivel = 'estatico';
  if (texto && fixarTexto(texto)) return;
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
