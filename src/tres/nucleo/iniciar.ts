import * as THREE from 'three';
import { CAPITULOS, type CapituloId } from '../../conteudo/ids';
import { REGISTRO } from '../capitulos/registro';
import { criarPalco } from './palco';
import { ajustarPorQuadros } from './qualidade';
import { pesosDasSecoes, posicaoDaRolagem } from './rolagem';
import type { CenaDoCapitulo, Nivel } from './tipos';

const DESLOCAMENTO_DESKTOP: Record<CapituloId, [number, number]> = {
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

const QUADROS_DE_AQUECIMENTO = 30;
const SUAVIDADE = 4.8;

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

/**
 * Sobe o palco 3D atrás do conteúdo e o conduz pela rolagem. Chamado só pelo carregador, depois do `load`.
 * Lança se o WebGL não existir; o carregador cai para o nível estático.
 */
export async function iniciar(nivelInicial: Nivel): Promise<void> {
  const raiz = document.documentElement;
  const palco = criarPalco(nivelInicial, document.body);
  const secoes = CAPITULOS.flatMap((id) => {
    const elemento = document.getElementById(id);
    return elemento ? [{ id, elemento }] : [];
  });
  const cenas = new Map<CapituloId, CenaDoCapitulo>();
  const montando = new Set<CapituloId>();
  let topos: number[] = [];
  let posicao = 0;
  let quadroId = 0;
  let ativo = true;
  let anterior = 0;
  let inicio = 0;
  let aquecimento = QUADROS_DE_AQUECIMENTO;
  let amostras: number[] = [];

  const posicaoCamera = new THREE.Vector3(0, 0, 10);
  const alvoCamera = new THREE.Vector3();
  const somaPosicao = new THREE.Vector3();
  const somaAlvo = new THREE.Vector3();

  const medir = () => {
    topos = secoes.map(({ elemento }) => elemento.getBoundingClientRect().top + window.scrollY);
  };

  const montar = (id: CapituloId) => {
    const fabrica = REGISTRO[id];
    if (!fabrica || cenas.has(id) || montando.has(id)) return;
    montando.add(id);
    fabrica()
      .then((capitulo) => capitulo.montar(palco))
      .then((cena) => {
        if (ativo) cenas.set(id, cena);
        else cena.descartar();
      })
      .catch(() => montando.delete(id));
  };

  const encerrar = () => {
    if (!ativo) return;
    ativo = false;
    cancelAnimationFrame(quadroId);
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    window.removeEventListener('resize', aoRedimensionar);
    observador.disconnect();
    for (const cena of cenas.values()) cena.descartar();
    cenas.clear();
    palco.encerrar();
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

  const quadro = (agora: number) => {
    if (!ativo) return;
    const dt = Math.min((agora - anterior) / 1000, 0.1);
    const tempo = (agora - inicio) / 1000;
    const bruto = agora - anterior;
    anterior = agora;

    if (aquecimento > 0) aquecimento -= 1;
    else if (bruto > 0 && bruto < 500) {
      amostras.push(1000 / bruto);
      if (amostras.length > 120) amostras = amostras.slice(-120);
      const ajustado = ajustarPorQuadros(palco.nivel, amostras);
      if (ajustado !== palco.nivel) {
        amostras = [];
        aquecimento = QUADROS_DE_AQUECIMENTO;
        rebaixar(ajustado);
        if (!ativo) return;
      }
    }

    const alvo = posicaoDaRolagem(topos, window.scrollY, window.innerHeight);
    posicao += (alvo - posicao) * (1 - Math.exp(-dt * SUAVIDADE));
    const pesos = pesosDasSecoes(posicao, secoes.length);

    let somaPesos = 0;
    let solida = 0;
    let deslocX = 0;
    let deslocY = 0;
    somaPosicao.set(0, 0, 0);
    somaAlvo.set(0, 0, 0);
    secoes.forEach(({ id }, k) => {
      const peso = pesos[k] ?? 0;
      if (peso > 0) montar(id);
      const deslocamento = DESLOCAMENTO_DESKTOP[id];
      deslocX += deslocamento[0] * peso;
      deslocY += deslocamento[1] * peso;
      const cena = cenas.get(id);
      if (!cena) return;
      cena.atualizar(peso, tempo, dt);
      if (peso <= 0) return;
      const visao = cena.camera(limitar(posicao - k, 0, 1));
      somaPosicao.addScaledVector(visao.posicao, peso);
      somaAlvo.addScaledVector(visao.alvo, peso);
      somaPesos += peso;
      if (cena.solida) solida = Math.max(solida, peso);
    });
    if (somaPesos > 0) {
      posicaoCamera.copy(somaPosicao).divideScalar(somaPesos);
      alvoCamera.copy(somaAlvo).divideScalar(somaPesos);
    }
    palco.camera.position.copy(posicaoCamera);
    palco.camera.lookAt(alvoCamera);
    if (palco.celular) palco.enquadrar(0, 0, 1);
    else palco.enquadrar(deslocX, deslocY, 1);

    palco.bloom.strength = (palco.celular ? 0.95 : 1.15) * (1 - 0.5 * solida);
    palco.bloom.threshold = 0.06 + 0.72 * solida;
    palco.desenhar();
    quadroId = requestAnimationFrame(quadro);
  };

  const retomar = () => {
    cancelAnimationFrame(quadroId);
    anterior = performance.now();
    aquecimento = QUADROS_DE_AQUECIMENTO;
    amostras = [];
    quadroId = requestAnimationFrame(quadro);
  };

  function aoMudarVisibilidade() {
    if (!ativo) return;
    if (document.hidden) cancelAnimationFrame(quadroId);
    else retomar();
  }
  function aoRedimensionar() {
    palco.redimensionar();
    medir();
  }
  const observador = new ResizeObserver(medir);

  palco.renderer.domElement.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    encerrar();
  });
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  window.addEventListener('resize', aoRedimensionar);
  observador.observe(document.body);
  medir();
  posicao = posicaoDaRolagem(topos, window.scrollY, window.innerHeight);
  raiz.dataset.nivel = palco.nivel;
  inicio = performance.now();
  if (!document.hidden) retomar();
}
