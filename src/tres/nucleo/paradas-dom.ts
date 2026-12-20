import { CAPITULOS_3D } from '../../conteudo/ids';
import { consultaDoCelular } from './celular';
import { type EntradaDasParadas, type Faixa, paradasDoCelular } from './paradas';

const faixaDe = (elemento: Element | null): Faixa | null => {
  if (!elemento) return null;
  const caixa = elemento.getBoundingClientRect();
  return caixa.height > 0 ? { topo: caixa.top + window.scrollY, altura: caixa.height } : null;
};

/**
 * Marcadores de encaixe da rolagem: um `span` absoluto por parada, invisível e fora do layout, que o CSS da home
 * alinha ao topo da janela (`scroll-snap-align: start`). As posições vêm da geometria medida e são refeitas quando
 * a página muda de tamanho.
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

  const medir = (): EntradaDasParadas => ({
    geometria: {
      topos: secoes.map((secao) => secao.getBoundingClientRect().top + window.scrollY),
      alturas: secoes.map((secao) => secao.getBoundingClientRect().height),
      alturaDocumento: document.documentElement.scrollHeight,
    },
    alturaJanela: window.innerHeight,
    vista: faixaDe(document.querySelector('#sala .vista')),
    fichas: faixaDe(document.querySelector('#sala .fichas')),
    contato: faixaDe(document.getElementById('contato')),
  });

  const refazer = () => {
    agendado = false;
    const raiz = document.documentElement;
    delete raiz.dataset.paradas;
    const ativo = celular.matches && raiz.dataset.painel === 'on' && raiz.dataset.nivel !== 'estatico';
    const paradas = ativo ? paradasDoCelular(medir()) : [];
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

  new ResizeObserver(agendar).observe(document.body);
  window.addEventListener('resize', agendar);
  celular.addEventListener('change', agendar);
  new MutationObserver(agendar).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-painel', 'data-nivel'],
  });
  void document.fonts?.ready.then(agendar);
  agendar();
}

if (typeof document !== 'undefined') iniciarParadas();
