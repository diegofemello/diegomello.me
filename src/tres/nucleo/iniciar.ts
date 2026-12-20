import * as THREE from 'three';
import { CAPITULOS_3D, type CapituloId } from '../../conteudo/ids';
import { ANTECEDENCIA_DO_PREPARO, CAMADA, PREPAROS, REGISTRO, SOLTAMENTOS } from '../capitulos/registro';
import {
  acumularPermanencia,
  desistiu,
  devePreparar,
  type EstadoDeMontagem,
  permaneceuOBastante,
  pesosDeMontagem,
  podeTentar,
  posicaoDeMontagem,
  registrarFalha,
  suavizar,
} from './montagem';
import {
  BARRA_DO_TOPO,
  consultaDoCelular,
  enquadramentoNoCelular,
  topoDoPalco,
  ZOOM_DO_ENQUADRAMENTO,
} from './celular';
import {
  cenaQueEmpresta,
  ENQUADRAMENTO_CELULAR,
  ENQUADRAMENTO_DESKTOP,
  mediaDasVisoes,
  type ParcelaDaVisao,
  type VisaoMedia,
  visaoEmprestada,
} from './enquadramento';
import { criarControleDoVoo } from './controle-do-voo';
import { criarPalco } from './palco';
import { estadoDosPaineis } from './paineis';
import { depoisDoMergulho } from './portao-da-sala';
import { digitando, ehCampoDeTexto, FIM_DA_DIGITACAO } from './digitacao-dom';
import { armarPortaoDaSala, avisarPortaoDaSala, portaoDaSala } from './portao-da-sala-dom';
import { ajustarPorQuadros } from './qualidade';
import { forcaDoClarao, pesosDeVisao } from './clarao';
import { recolherParaEstatico, recolherSecao } from './recolher';
import { estagioDaRolagem, type GeometriaDaPagina, pesosDasSecoes, suavizarDegrau } from './rolagem';
import type { CamadaGlobal, CenaDoCapitulo, ContextoDoQuadro, Nivel, VisaoDaCamera } from './tipos';
import { aplicarVoo, deveVoar, DURACAO_DO_VOO_MS, ESTRELAS, progressoDoVoo } from './voo';

const QUADROS_DE_AQUECIMENTO = 30;
const TOLERANCIA_DA_ANCORA_PX = 3;
const VALIDADE_DA_ANCORA_MS = 3000;
const DT_MAXIMO = 0.1;
const TAXA_DO_PALCO = 8.5;

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

/**
 * Sobe o palco 3D atrás do conteúdo e o conduz pela rolagem. Chamado só pelo carregador, depois do `load`.
 * Lança se o WebGL não existir; o carregador cai para o nível estático. Erro durante um quadro também
 * encerra o 3D e deixa só o HTML, com um aviso.
 */
export async function iniciar(nivelInicial: Nivel): Promise<void> {
  const raiz = document.documentElement;
  const palco = criarPalco(nivelInicial, document.body);
  const secoes = CAPITULOS_3D.flatMap((id) => {
    const elemento = document.getElementById(id);
    return elemento ? [{ id, elemento }] : [];
  });
  const ids = secoes.map((secao) => secao.id);
  const cenas = new Map<CapituloId, CenaDoCapitulo>();
  const montando = new Set<CapituloId>();
  const montagens = new Map<CapituloId, EstadoDeMontagem>();
  const permanencia = new Map<CapituloId, number>();
  const preparados = new Set<CapituloId>();
  const pesosParaMontar: number[] = secoes.map(() => 0);
  const pesosDaVisao: number[] = secoes.map(() => 0);
  const registrada = (k: number) => {
    const id = ids[k];
    return id !== undefined && REGISTRO[id] !== undefined && !desistiu(montagens.get(id));
  };
  let camada: CamadaGlobal | null = null;
  let geometria: GeometriaDaPagina = { topos: [], alturas: [], alturaDocumento: 0 };
  let posicao = 0;
  let quadroId = 0;
  let ativo = true;
  let anterior = 0;
  let inicio = 0;
  let aquecimento = QUADROS_DE_AQUECIMENTO;
  let amostras: number[] = [];
  let enquadramento = '';
  let ancora: { posicao: number; rolagem: number; ate: number } | null = null;
  let voo: { inicio: number; estrela: THREE.Vector3 } | null = null;
  const aDesvanecer = document.querySelectorAll<HTMLElement>('main, body > header');
  const desvanecerPagina = (opacidade: string, transicao: string) => {
    for (const elemento of aDesvanecer) {
      elemento.style.transition = transicao;
      elemento.style.opacity = opacidade;
    }
  };
  const controleDoVoo = criarControleDoVoo({
    agendar: (acao, ms) => window.setTimeout(acao, ms),
    desagendar: (id) => window.clearTimeout(id),
    navegar: (href) => window.location.assign(href),
    visivel: () => !document.hidden,
    desfazer: () => desvanecerPagina('', ''),
  });
  window.addEventListener('pageshow', (evento) => {
    controleDoVoo.aoRestaurar(evento.persisted);
    if (!evento.persisted || !comPortao) return;
    const restaurada = estagioDaRolagem(geometria, window.scrollY, window.innerHeight).posicao;
    if (depoisDoMergulho(restaurada, indiceDoMergulho)) avisarPortaoDaSala({ tipo: 'ancora' });
  });
  window.addEventListener('pagehide', controleDoVoo.aoSair);
  const alvoDaNavegacao = (window as Window & { navigation?: EventTarget }).navigation;
  alvoDaNavegacao?.addEventListener('navigateerror', controleDoVoo.aoFalhar);

  const visao: VisaoMedia = { posicao: new THREE.Vector3(0, 0, 10), alvo: new THREE.Vector3(), zoom: 1, deslocamento: [0, 0] };
  const parcelas: ParcelaDaVisao[] = secoes.map(() => ({ peso: 0, visao: null, padrao: ENQUADRAMENTO_CELULAR }));
  const emprestadas: VisaoMedia[] = secoes.map(() => ({
    posicao: new THREE.Vector3(),
    alvo: new THREE.Vector3(),
    zoom: 1,
    deslocamento: [0, 0],
  }));
  const emprestimo: (VisaoDaCamera | null)[] = secoes.map(() => null);
  const montadaEm = (j: number) => {
    const id = ids[j];
    return id !== undefined && cenas.has(id);
  };

  const titulo = secoes[0]?.id === 'abertura' ? secoes[0].elemento.querySelector('h1') : null;
  const contato = document.getElementById('contato');
  const cabecalho = document.querySelector('body > header');
  let topoDoPainel = window.innerHeight;
  let painelLigadoAntes = false;

  const indiceDoMergulho = ids.indexOf('mergulho');
  const comPortao = indiceDoMergulho >= 0 && ids.includes('sala');
  const indiceDoCorte = indiceDoMergulho >= 0 && ids[indiceDoMergulho + 1] === 'sala' ? indiceDoMergulho : -1;
  const clarao = document.createElement('div');
  clarao.className = 'clarao-3d';
  clarao.setAttribute('aria-hidden', 'true');
  document.body.appendChild(clarao);
  let forcaDoClaraoAtual = 0;

  const medir = () => {
    geometria = {
      topos: secoes.map(({ elemento }) => elemento.getBoundingClientRect().top + window.scrollY),
      alturas: secoes.map(({ elemento }) => elemento.getBoundingClientRect().height),
      alturaDocumento: document.documentElement.scrollHeight,
    };
  };

  const reiniciarAmostragem = () => {
    amostras = [];
    aquecimento = QUADROS_DE_AQUECIMENTO;
  };

  const montar = (id: CapituloId) => {
    const fabrica = REGISTRO[id];
    if (!fabrica || cenas.has(id) || montando.has(id)) return;
    const agora = performance.now();
    if (!podeTentar(montagens.get(id), agora)) return;
    montando.add(id);
    fabrica()
      .then((capitulo) => capitulo.montar(palco))
      .then((cena) => {
        montando.delete(id);
        if (ativo) {
          cenas.set(id, cena);
          reiniciarAmostragem();
          if (id === 'sala') avisarPortaoDaSala({ tipo: 'pronta' });
        } else cena.descartar();
      })
      .catch(() => {
        montando.delete(id);
        const estado = registrarFalha(montagens.get(id), performance.now());
        montagens.set(id, estado);
        if (desistiu(estado)) {
          console.warn(`3D: o capítulo "${id}" não montou depois de ${estado.falhas} tentativas; a seção volta à altura do HTML.`);
          recolherSecao(id);
          if (id === 'sala') avisarPortaoDaSala({ tipo: 'desistiu' });
        }
      });
  };

  const preparar = (id: CapituloId) => {
    const preparo = PREPAROS[id];
    if (!preparo || preparados.has(id) || cenas.has(id) || montando.has(id)) return;
    preparados.add(id);
    preparo().catch(() => undefined);
  };

  const encerrar = () => {
    if (!ativo) return;
    ativo = false;
    avisarPortaoDaSala({ tipo: 'estatico' });
    cancelAnimationFrame(quadroId);
    if (voo) controleDoVoo.concluir();
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    document.removeEventListener('click', aoClicar, true);
    document.removeEventListener('click', aoClicarVerTudo, true);
    document.removeEventListener('focusin', aoFocar);
    window.removeEventListener('hashchange', aoMudarHash);
    consultaDoCelular().removeEventListener('change', aoMudarDeLimiar);
    for (const tipo of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(tipo, aoInterromper);
    window.removeEventListener('resize', aoRedimensionar);
    window.removeEventListener(FIM_DA_DIGITACAO, aoFimDaDigitacao);
    observador.disconnect();
    for (const cena of cenas.values()) cena.descartar();
    cenas.clear();
    camada?.descartar();
    camada = null;
    palco.encerrar();
    clarao.remove();
    for (const id of preparados) SOLTAMENTOS[id]?.().catch(() => undefined);
    recolherParaEstatico(raiz);
  };

  const rebaixar = (proximo: Nivel) => {
    if (proximo === 'estatico') {
      encerrar();
      return;
    }
    palco.aplicarNivel(proximo);
    raiz.dataset.nivel = proximo;
  };

  const corpoDoQuadro = (agora: number) => {
    const bruto = agora - anterior;
    const dt = limitar(bruto / 1000, 0, DT_MAXIMO);
    const tempo = (agora - inicio) / 1000;
    anterior = agora;

    if (aquecimento > 0) aquecimento -= 1;
    else if (bruto > 0 && bruto < 500) {
      amostras.push(1000 / bruto);
      if (amostras.length > 120) amostras = amostras.slice(-120);
      const ajustado = ajustarPorQuadros(palco.nivel, amostras);
      if (ajustado !== palco.nivel) {
        reiniciarAmostragem();
        rebaixar(ajustado);
        if (!ativo) return;
      }
    }

    const estagio = estagioDaRolagem(geometria, window.scrollY, window.innerHeight);
    posicao = suavizar(posicao, estagio.posicao, dt);
    const pesos = pesosDeVisao(posicao, secoes.length, indiceDoCorte, pesosDaVisao);
    if (ancora && (Math.abs(window.scrollY - ancora.rolagem) <= TOLERANCIA_DA_ANCORA_PX || agora > ancora.ate)) {
      ancora = null;
    }
    const posicaoDoAlvo = posicaoDeMontagem(estagio.posicao, ancora?.posicao ?? null);
    const pesosDoAlvo = pesosDasSecoes(posicaoDoAlvo, secoes.length);
    pesosDeMontagem(pesosDoAlvo, registrada, pesosParaMontar);
    const faseDoPortao = portaoDaSala.estado.fase;
    if (comPortao && faseDoPortao !== 'aberto' && (faseDoPortao === 'esperando' || posicaoDoAlvo >= indiceDoMergulho - 0.02)) {
      montar('sala');
    }
    let solidez = 0;
    for (let k = 0; k < secoes.length; k++) {
      const id = ids[k];
      if (id && cenas.get(id)?.solida) solidez = Math.max(solidez, suavizarDegrau(0.82, 0.99, pesos[k] ?? 0));
    }
    const quadro: ContextoDoQuadro = {
      posicao,
      indice: estagio.indice,
      fracao: estagio.fracao,
      dentro: estagio.dentro,
      ids,
      pesos,
      solidez,
      esperaDaSala: faseDoPortao === 'esperando',
    };

    camada?.atualizar(quadro, tempo, dt);

    for (let k = 0; k < secoes.length; k++) {
      const id = ids[k];
      const espera = emprestadas[k];
      emprestimo[k] = null;
      if (!id || !espera || (pesos[k] ?? 0) <= 0 || cenas.has(id)) continue;
      const j = cenaQueEmpresta(k, secoes.length, montadaEm);
      const doadoraId = ids[j];
      const doadora = doadoraId ? cenas.get(doadoraId) : undefined;
      if (!doadoraId || !doadora) continue;
      const padraoDaDoadora = palco.celular ? ENQUADRAMENTO_CELULAR : ENQUADRAMENTO_DESKTOP[doadoraId];
      emprestimo[k] = visaoEmprestada(doadora.camera(j < k ? 1 : 0), padraoDaDoadora, espera);
    }

    let forcaDoBloom = 1;
    let dominante: CenaDoCapitulo | null = null;
    let pesoDominante = 0;
    for (let k = 0; k < secoes.length; k++) {
      const id = ids[k];
      const parcela = parcelas[k];
      if (!id || !parcela) continue;
      const peso = pesos[k] ?? 0;
      parcela.peso = peso;
      parcela.visao = emprestimo[k] ?? null;
      parcela.padrao = palco.celular ? ENQUADRAMENTO_CELULAR : ENQUADRAMENTO_DESKTOP[id];
      if (devePreparar(k, pesosDoAlvo, pesosParaMontar, ANTECEDENCIA_DO_PREPARO[id] ?? 1)) preparar(id);
      permanencia.set(id, acumularPermanencia(permanencia.get(id) ?? 0, pesosParaMontar[k] ?? 0, dt));
      if (permaneceuOBastante(permanencia.get(id) ?? 0)) montar(id);
      const cena = cenas.get(id);
      if (!cena) continue;
      cena.atualizar(peso, tempo, dt, quadro);
      if (peso <= 0) continue;
      const fracao = k === estagio.indice ? estagio.fracao : k < estagio.indice ? 1 : 0;
      parcela.visao = cena.camera(fracao);
      forcaDoBloom *= cena.forcaDoBloom?.(peso) ?? 1;
      if (peso > pesoDominante) {
        pesoDominante = peso;
        dominante = cena;
      }
    }

    const forcaDoClaraoNova = forcaDoClarao(posicao, indiceDoMergulho);
    if (Math.abs(forcaDoClaraoNova - forcaDoClaraoAtual) > 0.004 || (forcaDoClaraoNova === 0) !== (forcaDoClaraoAtual === 0)) {
      forcaDoClaraoAtual = forcaDoClaraoNova;
      clarao.style.opacity = forcaDoClaraoNova.toFixed(3);
    }

    mediaDasVisoes(parcelas, visao, visao);
    if (voo && controleDoVoo.href() === null) voo = null;
    if (voo) {
      const decorrido = agora - voo.inicio;
      aplicarVoo(visao, voo.estrela, progressoDoVoo(decorrido));
      if (decorrido >= DURACAO_DO_VOO_MS) controleDoVoo.concluir();
    }
    palco.camera.position.copy(visao.posicao);
    palco.camera.lookAt(visao.alvo);
    const zoomFinal = visao.zoom;
    const deslocX = visao.deslocamento[0];
    const deslocY = visao.deslocamento[1];
    let sy = 0;
    let zoomDoPalco = 1;
    const painelLigado = estadoDosPaineis.ligado;
    if (painelLigado !== painelLigadoAntes) {
      painelLigadoAntes = painelLigado;
      topoDoPainel = window.innerHeight;
    }
    if (painelLigado) {
      const alturaJanela = window.innerHeight;
      const alvoDoTopo = topoDoPalco({
        alturaJanela,
        paineis: estadoDosPaineis.visibilidades.map((visibilidade, k) => ({
          visibilidade,
          altura: estadoDosPaineis.alturas[k] ?? 0,
        })),
        titulo: titulo ? { opacidade: estadoDosPaineis.opacidadeDoTitulo, topo: titulo.getBoundingClientRect().top } : null,
        contato: contato ? { topo: contato.getBoundingClientRect().top } : null,
      });
      topoDoPainel = suavizar(topoDoPainel, alvoDoTopo, dt, TAXA_DO_PALCO);
      const enquadre = enquadramentoNoCelular({
        alturaJanela,
        topoDoPainel,
        barra: cabecalho instanceof HTMLElement ? cabecalho.offsetHeight : BARRA_DO_TOPO,
        pesos,
        zooms: ids.map((id) => ZOOM_DO_ENQUADRAMENTO[id]),
      });
      sy = enquadre.sy;
      zoomDoPalco = enquadre.zoom;
    }
    const chave = `${deslocX.toFixed(4)}|${(deslocY + sy).toFixed(4)}|${(zoomFinal * zoomDoPalco).toFixed(4)}|${palco.camera.aspect.toFixed(4)}`;
    if (chave !== enquadramento) {
      enquadramento = chave;
      palco.enquadrar(deslocX, deslocY + sy, zoomFinal * zoomDoPalco);
    }
    palco.camera.updateMatrixWorld();
    for (const cena of cenas.values()) cena.aposCamera?.(palco, quadro);

    if (palco.bloom) {
      palco.bloom.strength = (palco.celular ? 0.95 : 1.15) * forcaDoBloom * (1 - 0.5 * solidez);
      palco.bloom.threshold = 0.06 + 0.72 * solidez;
    }
    if (dominante?.desenhar) dominante.desenhar(palco);
    else palco.desenhar();
  };

  const quadro = (agora: number) => {
    if (!ativo) return;
    try {
      corpoDoQuadro(agora);
    } catch (erro) {
      console.warn('3D desligado: erro durante o quadro.', erro instanceof Error ? erro.message : String(erro));
      encerrar();
      return;
    }
    if (ativo) quadroId = requestAnimationFrame(quadro);
  };

  const retomar = () => {
    cancelAnimationFrame(quadroId);
    anterior = performance.now();
    reiniciarAmostragem();
    quadroId = requestAnimationFrame(quadro);
  };

  const rolagemDoDestino = (destino: Element) => {
    const maximo = Math.max(0, geometria.alturaDocumento - window.innerHeight);
    const rolagem = limitar(destino.getBoundingClientRect().top + window.scrollY, 0, maximo);
    return { rolagem, posicao: estagioDaRolagem(geometria, rolagem, window.innerHeight).posicao };
  };
  const abrirParaODestino = (destino: Element, bloco: ScrollLogicalPosition | null) => {
    if (!comPortao || portaoDaSala.estado.fase === 'aberto') return;
    avisarPortaoDaSala({ tipo: 'ancora' });
    if (bloco) requestAnimationFrame(() => requestAnimationFrame(() => destino.scrollIntoView({ block: bloco })));
  };
  function aoClicar(evento: MouseEvent) {
    const ligacao = evento.target instanceof Element ? evento.target.closest('a[href^="#"]') : null;
    const id = ligacao?.getAttribute('href')?.slice(1);
    const destino = id ? document.getElementById(id) : null;
    if (!destino) return;
    const { rolagem, posicao: alvo } = rolagemDoDestino(destino);
    ancora = { posicao: alvo, rolagem, ate: performance.now() + VALIDADE_DA_ANCORA_MS };
    if (comPortao && depoisDoMergulho(alvo, indiceDoMergulho)) avisarPortaoDaSala({ tipo: 'ancora' });
  }
  function aoMudarHash() {
    let id = '';
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const destino = id ? document.getElementById(id) : null;
    if (destino && depoisDoMergulho(rolagemDoDestino(destino).posicao, indiceDoMergulho)) abrirParaODestino(destino, 'start');
  }
  function aoFocar(evento: FocusEvent) {
    const alvo = evento.target instanceof Element ? evento.target : null;
    if (alvo?.closest('#sala, #contato')) abrirParaODestino(alvo, ehCampoDeTexto(alvo) ? null : 'nearest');
  }
  function aoClicarVerTudo(evento: MouseEvent) {
    const qualquer = evento.target instanceof Element ? evento.target.closest('a[href]') : null;
    if (qualquer instanceof HTMLAnchorElement) controleDoVoo.aoCliqueEmLink(qualquer.href);
    if (voo || controleDoVoo.href() !== null || evento.defaultPrevented || evento.detail === 0) return;
    const ligacao = evento.target instanceof Element ? evento.target.closest('a.ver-tudo') : null;
    if (!(ligacao instanceof HTMLAnchorElement) || (ligacao.target !== '' && ligacao.target !== '_self') || ligacao.hasAttribute('download')) return;
    const secao = ligacao.closest('section')?.id;
    const capitulo = ids.find((id) => id === secao);
    const estrela = capitulo ? ESTRELAS[capitulo] : undefined;
    if (!capitulo || !estrela || !cenas.has(capitulo)) return;
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clique = { ctrl: evento.ctrlKey, meta: evento.metaKey, shift: evento.shiftKey, botao: evento.button };
    if (!deveVoar(palco.nivel, reduzir, clique)) return;
    evento.preventDefault();
    if (!controleDoVoo.iniciar(ligacao.href)) return;
    voo = { inicio: performance.now(), estrela };
    desvanecerPagina('0', `opacity ${Math.round(DURACAO_DO_VOO_MS * 0.7)}ms ease-in`);
  }
  function aoInterromper() {
    ancora = null;
  }
  function aoMudarVisibilidade() {
    if (!ativo) return;
    if (document.hidden) cancelAnimationFrame(quadroId);
    else retomar();
  }
  function aoMudarDeLimiar() {
    palco.redimensionar();
    medir();
  }
  function aoRedimensionar() {
    if (digitando()) return;
    palco.redimensionar();
    medir();
  }
  function aoFimDaDigitacao() {
    palco.redimensionar();
    medir();
  }
  const observador = new ResizeObserver(() => {
    if (!digitando()) medir();
  });

  palco.renderer.domElement.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    encerrar();
  });
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  document.addEventListener('click', aoClicar, true);
  document.addEventListener('click', aoClicarVerTudo, true);
  document.addEventListener('focusin', aoFocar);
  window.addEventListener('hashchange', aoMudarHash);
  for (const tipo of ['wheel', 'touchstart', 'keydown']) window.addEventListener(tipo, aoInterromper, { passive: true });
  window.addEventListener('resize', aoRedimensionar);
  window.addEventListener(FIM_DA_DIGITACAO, aoFimDaDigitacao);
  consultaDoCelular().addEventListener('change', aoMudarDeLimiar);
  observador.observe(document.body);
  medir();
  posicao = estagioDaRolagem(geometria, window.scrollY, window.innerHeight).posicao;
  raiz.dataset.nivel = palco.nivel;
  if (comPortao) {
    armarPortaoDaSala();
    if (depoisDoMergulho(posicao, indiceDoMergulho)) avisarPortaoDaSala({ tipo: 'ancora' });
  }

  if (CAMADA) {
    try {
      camada = await (await CAMADA()).montar(palco);
    } catch {
      console.warn('3D: a camada global não montou; seguindo sem ela.');
    }
    if (!ativo) {
      camada?.descartar();
      return;
    }
  }
  inicio = performance.now();
  if (!document.hidden) retomar();
}
