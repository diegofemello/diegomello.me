import { CAPITULOS_3D } from '../../conteudo/ids';
import { consultaDoCelular } from './celular';
import { type EntradaDasParadasDoDesktop, type Faixa, type Parada, paradasDoCelular, paradasDoDesktop, proximaParada } from './paradas';

/** Tempo em que os passos seguintes da roda são ignorados, até a rolagem suave chegar à parada. */
const DURACAO_DO_PASSO_MS = 700;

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
 * a página muda de tamanho. No desktop, o Chrome devolve ao ponto de partida um passo de roda (100 px) menor que a
 * metade do intervalo entre paradas, então o passo discreto da roda do mouse vai à parada seguinte por `scrollTo`;
 * trackpad, toque e teclado ficam com o encaixe nativo.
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
  let animandoAte = 0;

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
    const entalhe = evento.deltaMode === 0 && evento.deltaX === 0 && Number.isInteger(evento.deltaY) && Math.abs(evento.deltaY) >= 100;
    const alvo = evento.target;
    if (!noDesktop || !entalhe || evento.ctrlKey || (alvo instanceof Element && alvo.closest('dialog, .conversa'))) return;
    evento.preventDefault();
    const agora = performance.now();
    if (agora < animandoAte) return;
    const destino = proximaParada(paradasAtuais, window.scrollY, evento.deltaY > 0 ? 1 : -1);
    if (destino === null) return;
    animandoAte = agora + DURACAO_DO_PASSO_MS;
    window.scrollTo({ top: destino, behavior: 'smooth' });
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
