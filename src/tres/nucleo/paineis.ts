import { CAPITULOS_3D } from '../../conteudo/ids';
import { consultaDoCelular, rolagemParaLeitura, visibilidadeDoPainel } from './celular';
import { digitando, FIM_DA_DIGITACAO } from './digitacao-dom';
import { FRACAO_DA_ABERTURA, FRACAO_DO_CAPITULO } from './paradas';
import { estagioDaRolagem, type GeometriaDaPagina, suavizarDegrau } from './rolagem';

/**
 * Estado dos painéis do celular, lido pelo núcleo 3D para enquadrar o palco. Os painéis são conduzidos
 * aqui, sem three e sem esperar o 3D: o texto aparece pela rolagem mesmo que o 3D nunca suba. No modo digitação
 * (`digitacao-dom.ts`) nada se remede; a medição volta uma vez quando ele desliga.
 */
export const estadoDosPaineis = {
  ligado: false,
  visibilidades: [] as number[],
  alturas: [] as number[],
  opacidadeDoTitulo: 1,
};

const FRACAO_DE_LEITURA = FRACAO_DO_CAPITULO;
const FRACAO_DE_LEITURA_DA_ABERTURA = FRACAO_DA_ABERTURA;

if (typeof document !== 'undefined') iniciarPaineis();

function iniciarPaineis(): void {
  const raiz = document.documentElement;
  const secoes = CAPITULOS_3D.flatMap((id) => {
    const elemento = document.getElementById(id);
    return elemento ? [{ id, elemento }] : [];
  });
  const paineis = secoes.map(({ elemento }) => {
    const el = elemento.querySelector(':scope > .painel');
    return el instanceof HTMLElement ? { el, altura: 0, v: -1 } : null;
  });
  if (!paineis.some((painel) => painel !== null)) return;
  estadoDosPaineis.visibilidades = paineis.map(() => 0);
  estadoDosPaineis.alturas = paineis.map(() => 0);

  let geometria: GeometriaDaPagina = { topos: [], alturas: [], alturaDocumento: 0 };
  let ultimoEstagio = { indice: 0, dentro: 0 };
  let agendado = false;
  let opacidadeAplicada = -1;
  const celular = consultaDoCelular();

  const economizaDados = () => {
    const conexao = 'connection' in navigator ? navigator.connection : null;
    return typeof conexao === 'object' && conexao !== null && 'saveData' in conexao && conexao.saveData === true;
  };
  const deveLigar = () =>
    celular.matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !economizaDados();

  const medir = () => {
    geometria = {
      topos: secoes.map(({ elemento }) => elemento.getBoundingClientRect().top + window.scrollY),
      alturas: secoes.map(({ elemento }) => elemento.getBoundingClientRect().height),
      alturaDocumento: raiz.scrollHeight,
    };
    paineis.forEach((painel, k) => {
      if (painel) estadoDosPaineis.alturas[k] = painel.altura = painel.el.offsetHeight;
    });
  };

  const limpar = () => {
    paineis.forEach((painel, k) => {
      estadoDosPaineis.visibilidades[k] = 0;
      if (!painel) return;
      painel.el.style.removeProperty('transform');
      painel.el.removeAttribute('data-visivel');
      painel.v = -1;
    });
    secoes[0]?.elemento.style.removeProperty('--op');
    opacidadeAplicada = -1;
    estadoDosPaineis.opacidadeDoTitulo = 1;
  };

  const aplicar = () => {
    const alturaJanela = window.innerHeight;
    const estagio = estagioDaRolagem(geometria, window.scrollY, alturaJanela);
    ultimoEstagio = { indice: estagio.indice, dentro: estagio.dentro };
    const ligado = raiz.dataset.painel === 'on';
    if (ligado !== estadoDosPaineis.ligado) {
      estadoDosPaineis.ligado = ligado;
      if (!ligado) limpar();
    }
    if (!ligado) return;
    paineis.forEach((painel, k) => {
      if (!painel) return;
      const v = k === estagio.indice ? visibilidadeDoPainel(estagio.dentro, k === 0) : 0;
      estadoDosPaineis.visibilidades[k] = v;
      if (Math.abs(v - painel.v) <= 0.0005) return;
      painel.v = v;
      painel.el.style.transform = `translate3d(0, ${((1 - v) * 104).toFixed(2)}%, 0)`;
      if (v > 0.001) painel.el.setAttribute('data-visivel', '');
      else painel.el.removeAttribute('data-visivel');
    });
    const opacidade = 1 - suavizarDegrau(0.05, 0.3, window.scrollY / alturaJanela);
    estadoDosPaineis.opacidadeDoTitulo = opacidade;
    if (Math.abs(opacidade - opacidadeAplicada) > 0.002) {
      opacidadeAplicada = opacidade;
      secoes[0]?.elemento.style.setProperty('--op', opacidade.toFixed(3));
    }
  };

  const agendar = () => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => {
      agendado = false;
      aplicar();
    });
  };

  const medirEAplicar = () => {
    medir();
    agendar();
  };
  const remedir = () => {
    if (!digitando()) medirEAplicar();
  };

  const aoCruzarOLimiar = () => {
    const antes = raiz.dataset.painel === 'on';
    const depois = deveLigar();
    if (antes === depois) {
      remedir();
      return;
    }
    const leitura = ultimoEstagio;
    if (depois) raiz.dataset.painel = 'on';
    else delete raiz.dataset.painel;
    medir();
    window.scrollTo({
      top: rolagemParaLeitura(
        geometria.topos[leitura.indice] ?? 0,
        geometria.alturas[leitura.indice] ?? 0,
        window.innerHeight,
        leitura.dentro,
      ),
      behavior: 'instant',
    });
    aplicar();
  };

  const focoVisivel = (el: Element) => {
    try {
      return el.matches(':focus-visible');
    } catch {
      return true;
    }
  };

  const aoFocar = (evento: FocusEvent) => {
    if (raiz.dataset.painel !== 'on' || !(evento.target instanceof Element) || !focoVisivel(evento.target)) return;
    const dono = evento.target.closest('.painel');
    const k = paineis.findIndex((painel) => painel?.el === dono);
    if (k < 0 || (estadoDosPaineis.visibilidades[k] ?? 0) > 0.6) return;
    window.scrollTo({
      top: rolagemParaLeitura(
        geometria.topos[k] ?? 0,
        geometria.alturas[k] ?? 0,
        window.innerHeight,
        k === 0 ? FRACAO_DE_LEITURA_DA_ABERTURA : FRACAO_DE_LEITURA,
      ),
    });
  };

  if (deveLigar() && raiz.dataset.painel !== 'on') raiz.dataset.painel = 'on';
  medir();
  aplicar();
  window.addEventListener('scroll', agendar, { passive: true });
  window.addEventListener('resize', remedir);
  window.addEventListener(FIM_DA_DIGITACAO, medirEAplicar);
  celular.addEventListener('change', aoCruzarOLimiar);
  document.addEventListener('focusin', aoFocar);
  const observador = new ResizeObserver(remedir);
  observador.observe(document.body);
  for (const painel of paineis) if (painel) observador.observe(painel.el);
  void document.fonts?.ready.then(remedir);
}
