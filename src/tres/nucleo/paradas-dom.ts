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
  rolaNaFaixa,
  ultimaDoMergulho,
} from './paradas';
import { digitando, FIM_DA_DIGITACAO } from './digitacao-dom';
import { teclaDeAvanco, ultrapassou } from './portao-da-sala';
import { avisarPortaoDaSala, portaoDaSala } from './portao-da-sala-dom';

const TOLERANCIA_DA_PARADA_PX = 4;
const FOLGA_PARA_SEGUIR_PX = 48;
const INSISTENCIAS_DO_SEGUIR = 3;
const EMPURRAO_DO_TOQUE_PX = 12;

const editavel = (alvo: EventTarget | null, tecla: string): boolean =>
  alvo instanceof HTMLElement &&
  (alvo.isContentEditable ||
    alvo.closest('input, textarea, select, [contenteditable]') !== null ||
    (tecla === ' ' && alvo.closest('button, a[href], summary') !== null));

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
 * a página muda de tamanho. O Chrome devolve ao ponto de partida a roda e o trackpad quando o gesto é menor que a
 * metade do intervalo entre paradas, e o tipo de delta (preciso ou não) muda com o zoom e a escala; então, no desktop e
 * no painel (a janela estreita, também o zoom alto), toda roda vertical vira um passo à parada seguinte por `scrollTo`
 * (`decidirRoda`). Dentro de uma faixa livre das paradas do painel (o contato) a roda é nativa enquanto ainda anda no
 * sentido do gesto (`rolaNaFaixa`); na borda, no sentido de sair, vale o passo. Toque e teclado ficam com o encaixe nativo.
 * No painel, o 1º `wheel` vertical sem Ctrl liga `html[data-roda]` e o CSS da home tira o encaixe obrigatório (ele devolvia
 * a página à entrada da faixa e a roda nativa nunca a atravessava); `touchstart` desliga `data-roda` e o encaixe volta.
 * Com o portão da sala fechado (`data-sala='carregando'`) o encaixe fica, e segura teclado e toque em `mergulho-3`.
 *
 * Portão da sala: com `html[data-sala='carregando']` as paradas terminam na última do mergulho (o encaixe obrigatório
 * devolve a ela toque, trackpad e teclado, e a roda não tem passo seguinte). Na reta final (da metade do caminho entre
 * a penúltima e a última parada do mergulho em diante, onde o encaixe já leva à última), a raiz ganha
 * `touch-action: pan-up pinch-zoom` (só a rolagem para cima): o dedo que sobe não arrasta a página além, nem o toque
 * que começa enquanto o encaixe ainda chega à última (o valor vale desde o início do toque), onde o navegador o
 * entende. Ali, roda ou tecla para a frente (a roda também no painel da janela estreita, pelo mesmo caminho do desktop),
 * toque que empurra além (`ultrapassou`) ou dedo que sobe contam como intenção (`avisarPortaoDaSala`). A troca de
 * `data-sala` refaz as paradas na hora (antes da rolagem nativa de um clique em âncora) e, se o portão abriu com
 * `seguir`, a página vai em rolagem suave até a 1ª parada da sala; se o encaixe de uma roda ainda em curso a devolve à
 * última do mergulho, ela insiste no fim da rolagem (`scrollend`).
 *
 * Modo digitação (`digitacao-dom.ts`): com um campo de texto em foco, nada se refaz (o teclado encolhe a janela e o
 * navegador rola até o campo); ao sair dele (`FIM_DA_DIGITACAO`, ainda com `data-digitando`), as paradas se refazem
 * uma vez: o encaixe só volta com os marcadores novos, e a posição atual, válida neles, não salta.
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
  let roda = RODA_PARADA;
  let ultima: Parada | null = null;
  let primeiraDaSala: Parada | null = null;
  let toqueEm: number | null = null;
  const raiz = document.documentElement;
  let reta = Infinity;
  const fechado = () => raiz.dataset.sala === 'carregando' && ultima !== null;
  const naUltima = () => ultima !== null && window.scrollY >= ultima.de - TOLERANCIA_DA_PARADA_PX;
  const naReta = () => ultima !== null && window.scrollY >= reta;
  const intencao = () => avisarPortaoDaSala({ tipo: 'intencao', agora: performance.now() });
  let toqueTravado = false;
  const travarToque = () => {
    const travar = fechado() && naReta();
    if (travar === toqueTravado) return;
    toqueTravado = travar;
    raiz.style.touchAction = travar ? 'pan-up pinch-zoom' : '';
  };

  let insistencias = 0;
  const seguirParaASala = () => {
    if (!portaoDaSala.seguir || raiz.dataset.sala === 'carregando') return;
    const desiste =
      !ultima ||
      !primeiraDaSala ||
      insistencias >= INSISTENCIAS_DO_SEGUIR ||
      window.scrollY < Math.min(reta, ultima.de - FOLGA_PARA_SEGUIR_PX) ||
      window.scrollY >= primeiraDaSala.de - TOLERANCIA_DA_PARADA_PX;
    if (desiste || !primeiraDaSala) {
      portaoDaSala.seguir = false;
      return;
    }
    insistencias++;
    window.scrollTo({ top: primeiraDaSala.de, behavior: 'smooth' });
  };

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

  const remontar = () => {
    agendado = false;
    delete raiz.dataset.paradas;
    const emCelular = celular.matches && raiz.dataset.painel === 'on';
    const emDesktop = !celular.matches && raiz.dataset.tres === 'on';
    const ativo = (emCelular || emDesktop) && raiz.dataset.nivel !== 'estatico';
    const entrada = { ...medir(), ...(raiz.dataset.sala === 'carregando' ? { limite: 'mergulho' as const } : {}) };
    const paradas = !ativo ? [] : emCelular ? paradasDoCelular(entrada) : paradasDoDesktop(entrada);
    paradasAtuais = paradas;
    const k = ultimaDoMergulho(paradas);
    ultima = paradas[k] ?? null;
    const penultima = k > 0 ? paradas[k - 1] : undefined;
    reta = !ultima ? Infinity : penultima ? (penultima.de + ultima.de) / 2 : ultima.de - TOLERANCIA_DA_PARADA_PX;
    primeiraDaSala = k >= 0 ? (paradas[k + 1] ?? null) : null;
    if (!ativo) portaoDaSala.seguir = false;
    travarToque();
    while (caixa.children.length > paradas.length) caixa.lastElementChild?.remove();
    while (caixa.children.length < paradas.length) caixa.appendChild(document.createElement('span'));
    paradas.forEach((parada, k) => {
      const marcador = caixa.children[k];
      if (!(marcador instanceof HTMLElement)) return;
      marcador.dataset.parada = parada.rotulo;
      marcador.style.top = `${parada.de}px`;
      marcador.style.height = `${parada.ate - parada.de + window.innerHeight}px`;
    });
    if (paradas.length > 0) {
      requestAnimationFrame(() => {
        raiz.dataset.paradas = '';
        requestAnimationFrame(seguirParaASala);
      });
    }
  };

  const refazer = () => {
    agendado = false;
    if (!digitando()) remontar();
  };

  const agendar = () => {
    if (agendado || digitando()) return;
    agendado = true;
    requestAnimationFrame(refazer);
  };

  const aoRodar = (evento: WheelEvent) => {
    if (!evento.ctrlKey && Math.abs(evento.deltaY) > Math.abs(evento.deltaX)) raiz.dataset.roda = '';
    if (paradasAtuais.length === 0) return;
    const sentido = evento.deltaY < 0 ? -1 : 1;
    const nativo =
      evento.ctrlKey || rolaPorDentro(evento.target, sentido) || rolaNaFaixa(paradasAtuais, window.scrollY, sentido);
    const resultado = decidirRoda(roda, { deltaX: evento.deltaX, deltaY: evento.deltaY, agora: performance.now(), nativo });
    roda = resultado.estado;
    if (resultado.decisao === 'nativo') return;
    evento.preventDefault();
    if (resultado.direcao > 0 && fechado() && naUltima()) intencao();
    if (resultado.decisao !== 'passo') return;
    const destino = proximaParada(paradasAtuais, window.scrollY, resultado.direcao);
    if (destino !== null) window.scrollTo({ top: destino, behavior: 'smooth' });
  };
  const aoTeclar = (evento: KeyboardEvent) => {
    if (!fechado() || evento.defaultPrevented || evento.altKey || evento.ctrlKey || evento.metaKey) return;
    if (!teclaDeAvanco(evento.key, evento.shiftKey) || editavel(evento.target, evento.key) || document.querySelector('dialog[open]')) return;
    if (evento.key === 'End' || naUltima()) intencao();
  };
  const aoRolar = () => {
    travarToque();
    if (fechado() && ultima && ultrapassou(window.scrollY, ultima.de)) intencao();
  };
  const aoTocar = (evento: TouchEvent) => {
    delete raiz.dataset.roda;
    toqueEm = evento.touches.length === 1 ? (evento.touches[0]?.clientY ?? null) : null;
  };
  const aoArrastar = (evento: TouchEvent) => {
    const y = evento.touches[0]?.clientY;
    if (toqueEm === null || y === undefined || toqueEm - y < EMPURRAO_DO_TOQUE_PX) return;
    if (fechado() && naReta()) intencao();
  };
  window.addEventListener('wheel', aoRodar, { passive: false });
  window.addEventListener('keydown', aoTeclar);
  window.addEventListener('scroll', aoRolar, { passive: true });
  window.addEventListener('scrollend', seguirParaASala);
  window.addEventListener('touchstart', aoTocar, { passive: true });
  window.addEventListener('touchmove', aoArrastar, { passive: true });
  new ResizeObserver(agendar).observe(document.body);
  window.addEventListener('resize', agendar);
  window.addEventListener(FIM_DA_DIGITACAO, remontar);
  celular.addEventListener('change', agendar);
  new MutationObserver((registros) => {
    if (registros.some((registro) => registro.attributeName === 'data-sala')) refazer();
    else agendar();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-painel', 'data-nivel', 'data-tres', 'data-sala'],
  });
  void document.fonts?.ready.then(agendar);
  agendar();
}

if (typeof document !== 'undefined') iniciarParadas();
