import * as THREE from 'three';
import { CORES_DAS_FAMILIAS } from '../../dados/constelacao';
import type { Capitulo, CenaDoCapitulo, Palco, VisaoDaCamera } from '../nucleo/tipos';
import {
  corLinear,
  criarAleatorio,
  DURACAO_DA_CHEGADA,
  gerarPartidas,
  layoutDaConstelacao,
  NOS_DA_CONSTELACAO,
  PARES,
  SEMENTE,
  type Vetor,
} from '../particulas/formas';
import { caixasDeLeitura, uniformsDaMascara } from '../particulas/mascara';
import { BRILHO_SEM_BLOOM } from '../particulas/nebulosa';
import { criarCamadaDeRotulos, criarRotulo, posicionar, projetar, retangulosDoTexto, type Rotulo } from '../particulas/rotulos';
import { FRAGMENTO_DO_PONTO, VERTICE_DO_PONTO, VERTICE_DO_PULSO } from '../particulas/shaders';

const GIRO_POR_SEGUNDO = 0.0335;
const DISTANCIA_DESKTOP = 13.2;
const DISTANCIA_CELULAR = 13.6;
const DESLOCAMENTO_DESKTOP: readonly [number, number] = [0.19, 0.1];
const ZOOM_DESKTOP = 0.9;
const EIXO_X = new THREE.Vector3(1, 0, 0);
const EIXO_Y = new THREE.Vector3(0, 1, 0);

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const clarear = (cor: Vetor, fracao: number): Vetor => [
  cor[0] + (1 - cor[0]) * fracao,
  cor[1] + (1 - cor[1]) * fracao,
  cor[2] + (1 - cor[2]) * fracao,
];
const corDoNo = (i: number) => corLinear(CORES_DAS_FAMILIAS[NOS_DA_CONSTELACAO[i]?.familia ?? 'trajetoria']);

function pontosMateriais(uniforms: Record<string, THREE.IUniform>, vertexShader: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: FRAGMENTO_DO_PONTO,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Abertura: a câmera gira devagar em volta da constelação (e segue o mouse de leve); os núcleos dos nós, as
 * ligações e os pulsos que correm nelas; e os rótulos (os 3 projetos em destaque; no celular, só eles).
 */
export const capitulo: Capitulo = {
  id: 'abertura',
  async montar(palco: Palco): Promise<CenaDoCapitulo> {
    const layout = layoutDaConstelacao();
    const nos = NOS_DA_CONSTELACAO;
    const rnd = criarAleatorio(SEMENTE + 11);
    const grupo = new THREE.Group();
    grupo.visible = false;

    const u = {
      tempo: { value: 0 },
      intro: { value: 0 },
      pix: { value: 1 },
      visivel: { value: 0 },
      brilho: { value: 1 },
    };

    const nucleos = new THREE.BufferGeometry();
    {
      const n = nos.length;
      const posicoes = new Float32Array(n * 3);
      const cores = new Float32Array(n * 3);
      const dados = new Float32Array(n * 2);
      const partidas = gerarPartidas(n, SEMENTE + 12);
      nos.forEach((no, i) => {
        posicoes.set(layout[i] ?? [0, 0, 0], i * 3);
        cores.set(clarear(corDoNo(i), no.porte >= 2 ? 0.45 : 0.3), i * 3);
        dados[i * 2] = no.porte === 3 ? 11 : no.porte === 2 ? 8 : 4.6;
        dados[i * 2 + 1] = partidas.fases[i] ?? 0;
      });
      nucleos.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
      nucleos.setAttribute('aInicio', new THREE.BufferAttribute(partidas.inicios, 3));
      nucleos.setAttribute('aCor', new THREE.BufferAttribute(cores, 3));
      nucleos.setAttribute('aDados', new THREE.BufferAttribute(dados, 2));
    }
    const materialDosNucleos = pontosMateriais(
      { uTempo: u.tempo, uIntro: u.intro, uPix: u.pix, uVisivel: u.visivel, uBrilho: u.brilho, ...uniformsDaMascara },
      VERTICE_DO_PONTO,
    );

    const linhas = new THREE.BufferGeometry();
    {
      const posicoes = new Float32Array(PARES.length * 6);
      const cores = new Float32Array(PARES.length * 6);
      PARES.forEach(([a, b], i) => {
        posicoes.set([...(layout[a] ?? [0, 0, 0]), ...(layout[b] ?? [0, 0, 0])], i * 6);
        cores.set([...corDoNo(a), ...corDoNo(b)], i * 6);
      });
      linhas.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
      linhas.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    }
    const materialDasLinhas = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pulsos = new THREE.BufferGeometry();
    {
      const lista = PARES.flatMap(([a, b]) => {
        const grande = (nos[a]?.porte ?? 1) >= 2 || (nos[b]?.porte ?? 1) >= 2;
        return Array.from({ length: grande ? 2 : 1 }, () => (rnd() < 0.5 ? [b, a] : [a, b]));
      });
      const origens = new Float32Array(lista.length * 3);
      const destinos = new Float32Array(lista.length * 3);
      const cores = new Float32Array(lista.length * 3);
      const movimento = new Float32Array(lista.length * 3);
      lista.forEach(([de = 0, para = 0], i) => {
        origens.set(layout[de] ?? [0, 0, 0], i * 3);
        destinos.set(layout[para] ?? [0, 0, 0], i * 3);
        cores.set(clarear(corDoNo(para), 0.5), i * 3);
        movimento.set([0.06 + rnd() * 0.12, rnd(), 3.2 + rnd() * 1.6], i * 3);
      });
      pulsos.setAttribute('position', new THREE.BufferAttribute(origens, 3));
      pulsos.setAttribute('aDestino', new THREE.BufferAttribute(destinos, 3));
      pulsos.setAttribute('aCor', new THREE.BufferAttribute(cores, 3));
      pulsos.setAttribute('aMovimento', new THREE.BufferAttribute(movimento, 3));
    }
    const materialDosPulsos = pontosMateriais(
      { uTempo: u.tempo, uIntro: u.intro, uPix: u.pix, uVisivel: u.visivel, ...uniformsDaMascara },
      VERTICE_DO_PULSO,
    );

    for (const objeto of [
      new THREE.LineSegments(linhas, materialDasLinhas),
      new THREE.Points(nucleos, materialDosNucleos),
      new THREE.Points(pulsos, materialDosPulsos),
    ]) {
      objeto.frustumCulled = false;
      grupo.add(objeto);
    }
    palco.cena.add(grupo);

    const ingles = document.documentElement.lang.startsWith('en');
    const camada = criarCamadaDeRotulos();
    const rotulos: Rotulo[] = nos.map((no) => {
      const projeto = no.porte >= 2;
      const texto = ingles && no.en ? no.en : no.rotulo;
      return criarRotulo(camada, texto, projeto ? 'projeto' : 'no', projeto ? [22, -9] : [10, -7]);
    });
    const secao = document.getElementById('abertura');
    const tela = { x: 0, y: 0, ok: false };

    const ponteiro = { x: 0, y: 0 };
    const alvoDoPonteiro = { x: 0, y: 0 };
    const aoMover = (evento: PointerEvent) => {
      if (evento.pointerType !== 'mouse') return;
      alvoDoPonteiro.x = evento.clientX / window.innerWidth - 0.5;
      alvoDoPonteiro.y = evento.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener('pointermove', aoMover, { passive: true });

    let tempoAtual = 0;
    let pesoAtual = 0;
    const noDesktop: VisaoDaCamera = {
      posicao: new THREE.Vector3(),
      alvo: new THREE.Vector3(),
      deslocamento: DESLOCAMENTO_DESKTOP,
      zoom: ZOOM_DESKTOP,
    };
    const noCelular: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };

    return {
      solida: false,
      camera() {
        const visao = palco.celular ? noCelular : noDesktop;
        visao.posicao
          .set(0, 1.6, palco.celular ? DISTANCIA_CELULAR : DISTANCIA_DESKTOP)
          .applyAxisAngle(EIXO_X, -ponteiro.y * 0.14)
          .applyAxisAngle(EIXO_Y, tempoAtual * GIRO_POR_SEGUNDO - ponteiro.x * 0.24);
        return visao;
      },
      atualizar(peso, tempo, dt) {
        tempoAtual = tempo;
        pesoAtual = peso;
        grupo.visible = peso > 0.001;
        const seguir = 1 - Math.exp(-dt * 2.4);
        ponteiro.x += (alvoDoPonteiro.x - ponteiro.x) * seguir;
        ponteiro.y += (alvoDoPonteiro.y - ponteiro.y) * seguir;
        if (!grupo.visible) return;
        const intro = Math.min(1, tempo / DURACAO_DA_CHEGADA);
        const alto = palco.nivel === 'alto';
        u.tempo.value = tempo;
        u.intro.value = intro;
        u.pix.value = (palco.renderer.getPixelRatio() * window.innerHeight) / 900;
        u.visivel.value = peso;
        u.brilho.value = alto ? 1 : BRILHO_SEM_BLOOM;
        materialDasLinhas.opacity = 0.13 * suave(0.55, 1, intro) * peso * (alto ? 1 : BRILHO_SEM_BLOOM);
      },
      aposCamera(palcoAtual) {
        const intro = Math.min(1, tempoAtual / DURACAO_DA_CHEGADA);
        const mostrar = intro > 0.85 && pesoAtual > 0.7;
        if (!mostrar && rotulos.every((rotulo) => rotulo.opacidade === '0')) return;
        const texto = mostrar ? [...retangulosDoTexto(secao), ...caixasDeLeitura()] : [];
        rotulos.forEach((rotulo, i) => {
          const projeto = (nos[i]?.porte ?? 1) >= 2;
          const visivel = mostrar && (projeto || !palcoAtual.celular);
          projetar(layout[i] ?? [0, 0, 0], palcoAtual.camera, tela);
          posicionar(rotulo, tela.x, tela.y, visivel && tela.ok ? (projeto ? 1 : 0.72) : 0, texto);
        });
      },
      descartar() {
        window.removeEventListener('pointermove', aoMover);
        palco.cena.remove(grupo);
        nucleos.dispose();
        linhas.dispose();
        pulsos.dispose();
        materialDosNucleos.dispose();
        materialDasLinhas.dispose();
        materialDosPulsos.dispose();
        camada.remove();
      },
    };
  },
};
