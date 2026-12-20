import type { CasoId } from '../../conteudo/ids';
import { CAMADA, REGISTRO } from '../capitulos/registro';
import { digitando, FIM_DA_DIGITACAO } from './digitacao-dom';
import { ENQUADRAMENTO_CELULAR, ENQUADRAMENTO_DESKTOP } from './enquadramento';
import { criarPalco } from './palco';
import { JanelaDeFps } from './qualidade';
import type { CamadaGlobal, CenaDoCapitulo, ContextoDoQuadro } from './tipos';

const QUADROS_DE_AQUECIMENTO = 30;
const DT_MAXIMO = 0.1;
const AMPLITUDE_DA_DERIVA = 0.3;
const VELOCIDADE_DA_DERIVA = 0.25;

/**
 * Aproximação extra no desktop (o quadro do caso é largo e baixo, não a janela inteira da home): multiplica o zoom
 * do enquadramento do capítulo. No celular vale 1.
 */
const ZOOM_NO_DESKTOP: Readonly<Record<CasoId, number>> = { bit: 1.3, harness: 1.15, firjan: 1.5, trajetoria: 1 };

/** Aproximação no celular, onde a forma estreita (a torre da Firjan) ficaria um tijolo no quadro baixo. */
const ZOOM_NO_CELULAR: Readonly<Record<CasoId, number>> = { bit: 1, harness: 1, firjan: 1.5, trajetoria: 1 };

/**
 * Deslocamento horizontal (fração da largura do quadro) que leva o centro da caixa da forma de cada caso ao centro
 * do quadro: as formas largas e assimétricas (harness, trajetória) cobrem só a parte esquerda do quadro sem ele.
 */
const CENTRO_NO_DESKTOP: Readonly<Record<CasoId, number>> = { bit: 0, harness: 0.12, firjan: 0, trajetoria: 0.14 };

/** No celular o harness vira coluna estreita (centrada sem deslocamento) e a trajetória segue larga demais para o quadro. */
const CENTRO_NO_CELULAR: Readonly<Record<CasoId, number>> = { bit: 0, harness: 0, firjan: 0, trajetoria: 0.18 };

type Mutavel<T> = { -readonly [K in keyof T]: T[K] };

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

/**
 * Sobe a cena de um estudo de caso no `hospedeiro` (altura fixa reservada pela página), em modo leve: nível `medio`
 * (pixel ratio 1, sem pós-processo), o mesmo capítulo e a mesma nebulosa da home, câmera à deriva em torno do meio
 * da leitura. Pausa fora da tela e com a aba oculta; cai para o estático se os quadros ficam lentos, se o contexto
 * WebGL se perde ou se um quadro falha. Lança sem deixar nada montado se o palco ou o capítulo não sobem.
 */
export async function iniciarCaso(hospedeiro: HTMLElement, id: CasoId): Promise<void> {
  const raiz = document.documentElement;
  const fabrica = REGISTRO[id];
  if (!fabrica) throw new Error(`3D: o capítulo "${id}" não está no registro.`);
  const palco = criarPalco('medio', hospedeiro);
  let camada: CamadaGlobal | null = null;
  let cena: CenaDoCapitulo;
  try {
    if (CAMADA) {
      try {
        camada = await (await CAMADA()).montar(palco);
      } catch {
        console.warn('3D: a camada global não montou; seguindo sem ela.');
      }
    }
    const capitulo = await fabrica();
    cena = await capitulo.montar(palco);
  } catch (erro) {
    camada?.descartar();
    palco.encerrar();
    throw erro;
  }

  const quadro: Mutavel<ContextoDoQuadro> = {
    posicao: 0,
    indice: 0,
    fracao: 0.5,
    dentro: 0.5,
    ids: [id],
    pesos: [1],
    solidez: cena.solida ? 1 : 0,
  };
  let ativo = true;
  let naTela = true;
  let quadroId = 0;
  let anterior = 0;
  let inicio = 0;
  let aquecimento = QUADROS_DE_AQUECIMENTO;
  const janela = new JanelaDeFps();
  let zoomAplicado = 0;
  let adiarRedimensao = 0;

  const ajustar = () => {
    const largura = hospedeiro.clientWidth;
    const altura = hospedeiro.clientHeight;
    if (largura === 0 || altura === 0) return;
    palco.renderer.setPixelRatio(1);
    palco.renderer.setSize(largura, altura, false);
    palco.camera.aspect = largura / altura;
    centrar();
  };

  function centrar() {
    const largura = hospedeiro.clientWidth;
    const altura = hospedeiro.clientHeight;
    if (largura === 0 || altura === 0) return;
    palco.camera.setViewOffset(largura, altura, -(palco.celular ? CENTRO_NO_CELULAR : CENTRO_NO_DESKTOP)[id] * largura, 0, largura, altura);
    palco.camera.updateProjectionMatrix();
  }

  const encerrar = () => {
    if (!ativo) return;
    ativo = false;
    cancelAnimationFrame(quadroId);
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    window.removeEventListener('resize', aoRedimensionarJanela);
    window.removeEventListener(FIM_DA_DIGITACAO, redimensionarAdiado);
    window.clearTimeout(adiarRedimensao);
    observadorDeTamanho.disconnect();
    observadorDeVisao.disconnect();
    cena.descartar();
    camada?.descartar();
    camada = null;
    palco.encerrar();
    raiz.dataset.nivel = 'estatico';
  };

  const corpoDoQuadro = (agora: number) => {
    const bruto = agora - anterior;
    const dt = limitar(bruto / 1000, 0, DT_MAXIMO);
    const tempo = (agora - inicio) / 1000;
    anterior = agora;
    if (aquecimento > 0) aquecimento -= 1;
    else if (bruto > 0 && bruto < 500) {
      janela.empurrar(1000 / bruto);
      if (janela.ajustar('medio') === 'estatico') {
        encerrar();
        return;
      }
    }
    const fracao = 0.5 + AMPLITUDE_DA_DERIVA * Math.sin(tempo * VELOCIDADE_DA_DERIVA);
    quadro.fracao = fracao;
    quadro.dentro = fracao;
    camada?.atualizar(quadro, tempo, dt);
    palco.veu.uTotalDeMascaras.value = 0;
    cena.atualizar(1, tempo, dt, quadro);
    const visao = cena.camera(fracao);
    const padrao = palco.celular ? ENQUADRAMENTO_CELULAR : ENQUADRAMENTO_DESKTOP[id];
    const zoom = (visao.zoom ?? padrao.zoom) * (palco.celular ? ZOOM_NO_CELULAR[id] : ZOOM_NO_DESKTOP[id]);
    palco.camera.position.copy(visao.posicao);
    palco.camera.lookAt(visao.alvo);
    if (zoom !== zoomAplicado) {
      zoomAplicado = zoom;
      palco.camera.zoom = zoom;
      centrar();
    }
    palco.camera.updateMatrixWorld();
    palco.desenhar();
  };

  const passo = (agora: number) => {
    if (!ativo) return;
    try {
      corpoDoQuadro(agora);
    } catch (erro) {
      console.warn('3D do caso desligado: erro durante o quadro.', erro instanceof Error ? erro.message : String(erro));
      encerrar();
      return;
    }
    if (ativo) quadroId = requestAnimationFrame(passo);
  };

  const retomar = () => {
    cancelAnimationFrame(quadroId);
    anterior = performance.now();
    janela.limpar();
    aquecimento = QUADROS_DE_AQUECIMENTO;
    quadroId = requestAnimationFrame(passo);
  };

  function aoMudarVisibilidade() {
    if (!ativo) return;
    if (document.hidden || !naTela) cancelAnimationFrame(quadroId);
    else retomar();
  }

  function aoRedimensionarJanela() {
    if (!digitando()) redimensionarAdiado();
  }

  function redimensionarAdiado() {
    window.clearTimeout(adiarRedimensao);
    adiarRedimensao = window.setTimeout(() => {
      if (!ativo) return;
      palco.redimensionar();
      ajustar();
      zoomAplicado = 0;
    }, 150);
  }

  const observadorDeTamanho = new ResizeObserver(ajustar);
  const observadorDeVisao = new IntersectionObserver((entradas) => {
    naTela = entradas.some((entrada) => entrada.isIntersecting);
    aoMudarVisibilidade();
  });
  palco.renderer.domElement.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    encerrar();
  });
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  window.addEventListener('resize', aoRedimensionarJanela);
  window.addEventListener(FIM_DA_DIGITACAO, redimensionarAdiado);
  observadorDeTamanho.observe(hospedeiro);
  observadorDeVisao.observe(hospedeiro);
  ajustar();
  inicio = performance.now();
  if (!document.hidden) retomar();
}
