import * as THREE from 'three';
import { CAPITULOS_3D, type CapituloId } from '../../conteudo/ids';
import { CAMADA, REGISTRO } from '../capitulos/registro';
import {
  acumularPermanencia,
  desistiu,
  type EstadoDeMontagem,
  permaneceuOBastante,
  podeTentar,
  posicaoDeMontagem,
  registrarFalha,
  suavizar,
} from './montagem';
import {
  BARRA_DO_TOPO,
  enquadramentoNoCelular,
  rolagemParaLeitura,
  topoDoPalco,
  visibilidadeDoPainel,
  ZOOM_DO_ENQUADRAMENTO,
} from './celular';
import { criarPalco } from './palco';
import { ajustarPorQuadros } from './qualidade';
import { estagioDaRolagem, type GeometriaDaPagina, pesosDasSecoes, suavizarDegrau } from './rolagem';
import type { CamadaGlobal, CenaDoCapitulo, ContextoDoQuadro, Nivel } from './tipos';

const DESLOCAMENTO_DESKTOP: Record<CapituloId, readonly [number, number]> = {
  abertura: [0.16, 0.07],
  bit: [0.14, 0.05],
  harness: [-0.2, 0],
  firjan: [0.2, 0],
  numeros: [-0.04, -0.17],
  trajetoria: [0, -0.2],
  mergulho: [0, 0],
  sala: [0.12, 0.1],
  contato: [0.12, 0.1],
};
const SEM_DESLOCAMENTO: readonly [number, number] = [0, 0];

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

  const posicaoCamera = new THREE.Vector3(0, 0, 10);
  const alvoCamera = new THREE.Vector3();
  const somaPosicao = new THREE.Vector3();
  const somaAlvo = new THREE.Vector3();

  const paineis = secoes.map(({ elemento }) => {
    const el = elemento.querySelector(':scope > .painel');
    return el instanceof HTMLElement ? { el, altura: 0, v: -1 } : null;
  });
  const titulo = secoes[0]?.id === 'abertura' ? secoes[0].elemento.querySelector('h1') : null;
  const contato = document.getElementById('contato');
  const cabecalho = document.querySelector('body > header');
  let painelAtivo = false;
  let topoDoPainel = window.innerHeight;
  let opacidadeDoTitulo = -1;

  const medir = () => {
    geometria = {
      topos: secoes.map(({ elemento }) => elemento.getBoundingClientRect().top + window.scrollY),
      alturas: secoes.map(({ elemento }) => elemento.getBoundingClientRect().height),
      alturaDocumento: document.documentElement.scrollHeight,
    };
    for (const painel of paineis) if (painel) painel.altura = painel.el.offsetHeight;
  };

  const limparPaineis = () => {
    for (const painel of paineis) {
      if (!painel) continue;
      painel.el.style.removeProperty('transform');
      painel.v = -1;
    }
    secoes[0]?.elemento.style.removeProperty('--op');
    opacidadeDoTitulo = -1;
  };

  const sincronizarPainel = () => {
    painelAtivo = palco.celular;
    if (painelAtivo) raiz.dataset.painel = 'on';
    else {
      delete raiz.dataset.painel;
      limparPaineis();
    }
    topoDoPainel = window.innerHeight;
    medir();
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
        } else cena.descartar();
      })
      .catch(() => {
        montando.delete(id);
        const estado = registrarFalha(montagens.get(id), performance.now());
        montagens.set(id, estado);
        if (desistiu(estado)) console.warn(`3D: o capítulo "${id}" não montou depois de ${estado.falhas} tentativas.`);
      });
  };

  const encerrar = () => {
    if (!ativo) return;
    ativo = false;
    cancelAnimationFrame(quadroId);
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    document.removeEventListener('click', aoClicar, true);
    document.removeEventListener('focusin', aoFocar);
    for (const tipo of ['wheel', 'touchstart', 'keydown']) window.removeEventListener(tipo, aoInterromper);
    window.removeEventListener('resize', aoRedimensionar);
    observador.disconnect();
    for (const cena of cenas.values()) cena.descartar();
    cenas.clear();
    camada?.descartar();
    camada = null;
    palco.encerrar();
    delete raiz.dataset.painel;
    limparPaineis();
    raiz.dataset.nivel = 'estatico';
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
    const pesos = pesosDasSecoes(posicao, secoes.length);
    if (ancora && (Math.abs(window.scrollY - ancora.rolagem) <= TOLERANCIA_DA_ANCORA_PX || agora > ancora.ate)) {
      ancora = null;
    }
    const pesosDoAlvo = pesosDasSecoes(posicaoDeMontagem(estagio.posicao, ancora?.posicao ?? null), secoes.length);
    const quadro: ContextoDoQuadro = { posicao, indice: estagio.indice, fracao: estagio.fracao, ids, pesos };

    camada?.atualizar(quadro, tempo, dt);

    let somaPesos = 0;
    let zoom = 0;
    let deslocX = 0;
    let deslocY = 0;
    let solidez = 0;
    let forcaDoBloom = 1;
    let dominante: CenaDoCapitulo | null = null;
    let pesoDominante = 0;
    somaPosicao.set(0, 0, 0);
    somaAlvo.set(0, 0, 0);
    for (let k = 0; k < secoes.length; k++) {
      const id = ids[k];
      if (!id) continue;
      const peso = pesos[k] ?? 0;
      permanencia.set(id, acumularPermanencia(permanencia.get(id) ?? 0, pesosDoAlvo[k] ?? 0, dt));
      if (permaneceuOBastante(permanencia.get(id) ?? 0)) montar(id);
      const cena = cenas.get(id);
      const padrao = palco.celular ? SEM_DESLOCAMENTO : DESLOCAMENTO_DESKTOP[id];
      if (!cena) {
        deslocX += padrao[0] * peso;
        deslocY += padrao[1] * peso;
        continue;
      }
      cena.atualizar(peso, tempo, dt, quadro);
      if (peso <= 0) continue;
      const fracao = k === estagio.indice ? estagio.fracao : k < estagio.indice ? 1 : 0;
      const visao = cena.camera(fracao);
      const desloc = visao.deslocamento ?? padrao;
      somaPosicao.addScaledVector(visao.posicao, peso);
      somaAlvo.addScaledVector(visao.alvo, peso);
      zoom += (visao.zoom ?? 1) * peso;
      deslocX += desloc[0] * peso;
      deslocY += desloc[1] * peso;
      somaPesos += peso;
      if (cena.solida) solidez = Math.max(solidez, suavizarDegrau(0.82, 0.99, peso));
      forcaDoBloom *= cena.forcaDoBloom?.(peso) ?? 1;
      if (peso > pesoDominante) {
        pesoDominante = peso;
        dominante = cena;
      }
    }

    if (somaPesos > 0) {
      posicaoCamera.copy(somaPosicao).divideScalar(somaPesos);
      alvoCamera.copy(somaAlvo).divideScalar(somaPesos);
    }
    palco.camera.position.copy(posicaoCamera);
    palco.camera.lookAt(alvoCamera);
    const zoomFinal = somaPesos > 0 ? zoom / somaPesos : 1;
    let sy = 0;
    let zoomDoPalco = 1;
    if (painelAtivo) {
      const alturaJanela = window.innerHeight;
      const visibilidades = paineis.map((painel, k) => {
        if (!painel) return 0;
        const v = k === estagio.indice ? visibilidadeDoPainel(estagio.dentro, k === 0) : 0;
        if (Math.abs(v - painel.v) > 0.0005) {
          painel.v = v;
          painel.el.style.transform = `translate3d(0, ${((1 - v) * 104).toFixed(2)}%, 0)`;
        }
        return v;
      });
      const opacidade = 1 - suavizarDegrau(0.05, 0.3, window.scrollY / alturaJanela);
      if (Math.abs(opacidade - opacidadeDoTitulo) > 0.002) {
        opacidadeDoTitulo = opacidade;
        secoes[0]?.elemento.style.setProperty('--op', opacidade.toFixed(3));
      }
      const alvoDoTopo = topoDoPalco({
        alturaJanela,
        paineis: paineis.map((painel, k) => ({ visibilidade: visibilidades[k] ?? 0, altura: painel?.altura ?? 0 })),
        titulo: titulo ? { opacidade, topo: titulo.getBoundingClientRect().top } : null,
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

  function aoClicar(evento: MouseEvent) {
    const ligacao = evento.target instanceof Element ? evento.target.closest('a[href^="#"]') : null;
    const id = ligacao?.getAttribute('href')?.slice(1);
    const destino = id ? document.getElementById(id) : null;
    if (!destino) return;
    const maximo = Math.max(0, geometria.alturaDocumento - window.innerHeight);
    const rolagem = limitar(destino.getBoundingClientRect().top + window.scrollY, 0, maximo);
    ancora = {
      posicao: estagioDaRolagem(geometria, rolagem, window.innerHeight).posicao,
      rolagem,
      ate: performance.now() + VALIDADE_DA_ANCORA_MS,
    };
  }
  function aoInterromper() {
    ancora = null;
  }
  function aoMudarVisibilidade() {
    if (!ativo) return;
    if (document.hidden) cancelAnimationFrame(quadroId);
    else retomar();
  }
  function aoFocar(evento: FocusEvent) {
    if (!painelAtivo || !(evento.target instanceof Element)) return;
    const dono = evento.target.closest('.painel');
    const k = paineis.findIndex((painel) => painel?.el === dono);
    const painel = paineis[k];
    if (!painel || painel.v > 0.6) return;
    window.scrollTo({
      top: rolagemParaLeitura(geometria.topos[k] ?? 0, geometria.alturas[k] ?? 0, window.innerHeight, k === 0 ? 0.46 : 0.3),
    });
  }
  function aoRedimensionar() {
    palco.redimensionar();
    if (palco.celular !== painelAtivo) sincronizarPainel();
    else medir();
  }
  const observador = new ResizeObserver(medir);

  palco.renderer.domElement.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    encerrar();
  });
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  document.addEventListener('click', aoClicar, true);
  for (const tipo of ['wheel', 'touchstart', 'keydown']) window.addEventListener(tipo, aoInterromper, { passive: true });
  window.addEventListener('resize', aoRedimensionar);
  document.addEventListener('focusin', aoFocar);
  observador.observe(document.body);
  for (const painel of paineis) if (painel) observador.observe(painel.el);
  sincronizarPainel();
  posicao = estagioDaRolagem(geometria, window.scrollY, window.innerHeight).posicao;
  raiz.dataset.nivel = palco.nivel;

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
