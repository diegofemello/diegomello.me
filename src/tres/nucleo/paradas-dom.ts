import { CAPITULOS_3D } from '../../conteudo/ids';
import { consultaDoCelular } from './celular';
import {
  decidirRoda,
  type EntradaDasParadasDoDesktop,
  type Faixa,
  type Parada,
  paradasDoCelular,
  paradasDoDesktop,
  proximaParada,
  RODA_PARADA,
} from './paradas';

/** Algum ancestral do alvo (dialog, conversa, caixa rolável) ainda rola nesse sentido: a roda é dele. */
const rolaPorDentro = (alvo: EventTarget | null, sentido: 1 | -1): boolean => {
  for (let e = alvo instanceof Element ? alvo : null; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    if (e.matches('dialog, .conversa')) return true;
    const overflow = getComputedStyle(e).overflowY;
    if ((overflow !== 'auto' && overflow !== 'scroll') || e.scrollHeight <= e.clientHeight + 1) continue;
    if (sentido > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 1 : e.scrollTop > 0) return true;
  }
  return false;
};

const faixaDe = (elemento: Element | null): Faixa | null => {
  if (!elemento) return null;
  const caixa = elemento.getBoundingClientRect();
  return caixa.height > 0 ? { topo: caixa.top + window.scrollY, altura: caixa.height } : null;
};

const conteudoDe = (secao: HTMLElement): Faixa | null => {
  const raiz = secao.querySelector(':scope > .conteudo');
  if (!raiz) return null;
  const caixas = Array.from(raiz.children, (filho) => filho.getBoundingClientRect()).filter((caixa) => caixa.height > 0);
  if (caixas.length === 0) return null;
  const topo = Math.min(...caixas.map((caixa) => caixa.top));
  const base = Math.max(...caixas.map((caixa) => caixa.bottom));
  const fixo = getComputedStyle(raiz).position === 'sticky';
  const origem = fixo
    ? secao.getBoundingClientRect().top + window.scrollY + parseFloat(getComputedStyle(secao).paddingTop)
    : topo + window.scrollY;
  return { topo: origem, altura: base - topo };
};

/**
 * Marcadores de encaixe da rolagem: um `span` absoluto por parada, invisível e fora do layout, que o CSS da home
 * alinha ao topo da janela (`scroll-snap-align: start`). As posições vêm da geometria medida e são refeitas quando
 * a página muda de tamanho. No desktop, o Chrome devolve ao ponto de partida a roda e o trackpad quando o gesto é menor que a
 * metade do intervalo entre paradas, e o tipo de delta (preciso ou não) muda com o zoom e a escala; então toda roda
 * vertical vira um passo à parada seguinte por `scrollTo` (`decidirRoda`). Toque e teclado ficam com o encaixe nativo.
 */
function iniciarParadas(): void {
  const secoes = CAPITULOS_3D.flatMap((id) => {
    const elemento = document.getElementById(id);
    return elemento ? [elemento] : [];
  });
  if (secoes.length !== CAPITULOS_3D.length) return;
  const celular = consultaDoCelular();
  const caixa = document.createElement('div');
  caixa.className = 'paradas';
  caixa.setAttribute('aria-hidden', 'true');
  document.body.appendChild(caixa);
  let agendado = false;
  let paradasAtuais: Parada[] = [];
  let noDesktop = false;
  let roda = RODA_PARADA;

  const medir = (): EntradaDasParadasDoDesktop => ({
    geometria: {
      topos: secoes.map((secao) => secao.getBoundingClientRect().top + window.scrollY),
      alturas: secoes.map((secao) => secao.getBoundingClientRect().height),
      alturaDocumento: document.documentElement.scrollHeight,
    },
    alturaJanela: window.innerHeight,
    vista: faixaDe(document.querySelector('#sala .vista')),
    fichas: faixaDe(document.querySelector('#sala .fichas')),
    contato: faixaDe(document.getElementById('contato')),
    conteudos: secoes.map(conteudoDe),
  });

  const refazer = () => {
    agendado = false;
    const raiz = document.documentElement;
    delete raiz.dataset.paradas;
    const emCelular = celular.matches && raiz.dataset.painel === 'on';
    const emDesktop = !celular.matches && raiz.dataset.tres === 'on';
    const ativo = (emCelular || emDesktop) && raiz.dataset.nivel !== 'estatico';
    const paradas = !ativo ? [] : emCelular ? paradasDoCelular(medir()) : paradasDoDesktop(medir());
    paradasAtuais = paradas;
    noDesktop = ativo && emDesktop;
    while (caixa.children.length > paradas.length) caixa.lastElementChild?.remove();
    while (caixa.children.length < paradas.length) caixa.appendChild(document.createElement('span'));
    paradas.forEach((parada, k) => {
      const marcador = caixa.children[k];
      if (!(marcador instanceof HTMLElement)) return;
      marcador.dataset.parada = parada.rotulo;
      marcador.style.top = `${parada.de}px`;
      marcador.style.height = `${parada.ate - parada.de + window.innerHeight}px`;
    });
    if (paradas.length > 0) requestAnimationFrame(() => (raiz.dataset.paradas = ''));
  };

  const agendar = () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(refazer);
  };

  const aoRodar = (evento: WheelEvent) => {
    if (!noDesktop) return;
    const sentido = evento.deltaY < 0 ? -1 : 1;
    const nativo = evento.ctrlKey || rolaPorDentro(evento.target, sentido);
    const resultado = decidirRoda(roda, { deltaX: evento.deltaX, deltaY: evento.deltaY, agora: performance.now(), nativo });
    roda = resultado.estado;
    if (resultado.decisao === 'nativo') return;
    evento.preventDefault();
    if (resultado.decisao !== 'passo') return;
    const destino = proximaParada(paradasAtuais, window.scrollY, resultado.direcao);
    if (destino !== null) window.scrollTo({ top: destino, behavior: 'smooth' });
  };
  window.addEventListener('wheel', aoRodar, { passive: false });
  new ResizeObserver(agendar).observe(document.body);
  window.addEventListener('resize', agendar);
  celular.addEventListener('change', agendar);
  new MutationObserver(agendar).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-painel', 'data-nivel', 'data-tres'],
  });
  void document.fonts?.ready.then(agendar);
  agendar();
}

if (typeof document !== 'undefined') iniciarParadas();
