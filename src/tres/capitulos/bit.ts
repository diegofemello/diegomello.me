import * as THREE from 'three';
import {
  ALTURA_DO_CABO,
  ARQ,
  type BlocoId,
  blocoNoEspaco,
  CENTRO_DO_CHAO,
  ESCALA_DO_CHAO,
  LIG,
  subtituloDaPlaca,
} from '../../dados/arquitetura-bit';
import { suavizar } from '../nucleo/montagem';
import { precompilar } from '../nucleo/precompilar';
import { suavizarDegrau } from '../nucleo/rolagem';
import type { Capitulo, CenaDoCapitulo, Palco, VisaoDaCamera } from '../nucleo/tipos';
import { corLinear, criarAleatorio, DURACAO_DA_CHEGADA, gerarBit, SEMENTE, type Vetor } from '../particulas/formas';
import { caixasDeLeitura } from '../particulas/mascara';
import { nebulosaMontada } from '../particulas/nebulosa';
import { matrizDaParalaxe, rotacaoDaParalaxe } from '../particulas/paralaxe';
import {
  type CaixaNaTela,
  criarCamadaDeRotulos,
  criarRotulo,
  FOLGA_DO_TEXTO,
  type GrupoDeObstaculos,
  menorFolga,
  posicionar,
  primeiroLivre,
  projetar,
  retangulosDoTexto,
  type Rotulo,
} from '../particulas/rotulos';
import { FRAGMENTO_DO_PONTO, MASCARA, VERTICE_DO_PULSO } from '../particulas/shaders';

const DISTANCIA = 45;
/**
 * Proporção (largura/altura) para a qual o enquadramento do desktop foi medido (1440×900). Mais estreita que ela,
 * a câmera recua na mesma razão: o diagrama ocupa a mesma fração da largura e não sai pela direita.
 */
const ASPECTO_DE_REFERENCIA = 1.6;
/**
 * Zoom da câmera do bit no celular, antes de o núcleo encolher o palco para caber acima do painel. O
 * `ZOOM_DO_ENQUADRAMENTO.bit` de `nucleo/celular.ts` é outra grandeza (peso desse encolhimento, não zoom): o zoom
 * final é este × `1/(1+(ampliação-1)·peso)`; a 390×844 a ampliação está no teto (2,3) e o fator é 0,658.
 */
const ZOOM_NO_CELULAR = 2.6;
/** Altura do alvo no celular: mais alta, a cena desce na tela e as placas de trás ficam longe da barra do topo. */
const ALTURA_DO_ALVO_NO_CELULAR = 1.3;
/**
 * Histerese das placas: apagada, a placa só acende com o texto da página a esta margem (px) além da folga e sem o
 * texto se aproximando, assim há `ESPERA_PARA_REACENDER` s, e com o capítulo presente e não saindo (opacidade pedida
 * de ao menos `PRESENCA_PARA_REACENDER`, sem cair): não acende só para apagar logo depois. Apagar continua imediato.
 */
const MARGEM_PARA_REACENDER = 16;
const ESPERA_PARA_REACENDER = 0.25;
const PRESENCA_PARA_REACENDER = 0.5;
const LONGE = 1e5;
const ISO = new THREE.Vector3(1, 1, 1).normalize();
const EIXO_Y = new THREE.Vector3(0, 1, 0);
const ALVO_DESKTOP = new THREE.Vector3(0.4, 0.9, 0);
const SUBIDA = 1.4;
const ALTURA_DOS_PACOTES = 0.07;
const PACOTES_POR_CABO = 3;
/**
 * Quanto o sólido apaga sob o texto (véu do palco), no próprio material: no `medio` não há o passo do véu depois
 * do bloom, e os blocos são opacos e claros (a 0,86 das partículas, os rótulos de 12 px caíam a 5,3 de contraste).
 */
const APAGAR_SOB_TEXTO = '0.95';
/** Fator de cor (sRGB) de cada face, na ordem do `BoxGeometry`: +x, -x, +y (topo), -y, +z, -z. */
const TOM_DAS_FACES = [-0.65, -0.8, -0.05, -0.8, -0.45, -0.8];

/** Cor do perfil clareada (f > 0) ou escurecida (f < 0) em sRGB, como o `tom()` do perfil, já em RGB linear. */
function tom(hex: string, f: number): Vetor {
  const n = parseInt(hex.slice(1), 16);
  const canal = (v: number) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f));
  const rgb = (canal(n >> 16) << 16) | (canal((n >> 8) & 255) << 8) | canal(n & 255);
  return corLinear(`#${(rgb | (1 << 24)).toString(16).slice(1)}`);
}

const SUBIR = `
attribute float aAtraso;
uniform float uSolido;
float subida() {
  float g = clamp(uSolido * 1.6 - aAtraso * 0.6, 0.0, 1.0);
  return 1.0 - pow(1.0 - g, 3.0);
}`;

const VERTICE_DO_SOLIDO = `
attribute vec3 aCor;
${SUBIR}
varying vec3 vCor;
varying float vSubida;
varying vec4 vClip;
void main() {
  float g = subida();
  vClip = projectionMatrix * modelViewMatrix * vec4(position + vec3(0.0, (1.0 - g) * ${SUBIDA.toFixed(2)}, 0.0), 1.0);
  gl_Position = g > 0.002 ? vClip : vec4(2.0, 2.0, 2.0, 1.0);
  vCor = aCor;
  vSubida = g;
}`;

const FRAGMENTO_DO_BLOCO = `
${MASCARA}
varying vec3 vCor;
varying float vSubida;
varying vec4 vClip;
void main() {
  gl_FragColor = vec4(vCor * vSubida * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

const FRAGMENTO_DA_ARESTA = `
${MASCARA}
varying vec3 vCor;
varying float vSubida;
varying vec4 vClip;
void main() {
  gl_FragColor = vec4(vCor, 0.55 * vSubida * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)));
  #include <colorspace_fragment>
}`;

const VERTICE_DO_CABO = `
attribute vec3 aCor;
attribute float aAo;
varying vec3 vCor;
varying float vAo;
varying vec4 vClip;
void main() {
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
  vCor = aCor;
  vAo = aAo;
}`;

const FRAGMENTO_DO_CABO = `
${MASCARA}
uniform float uTempo;
uniform float uFade;
varying vec3 vCor;
varying float vAo;
varying vec4 vClip;
void main() {
  float traco = step(0.75, fract(vAo / 0.36 - uTempo * 0.9));
  gl_FragColor = vec4(vCor * (0.35 + 0.65 * traco) * uFade * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

const blocos = ARQ.map(blocoNoEspaco);
const indiceDoBloco = new Map(ARQ.map((bloco, i) => [bloco.id, i]));
const centroDe = (id: BlocoId): Vetor => blocos[indiceDoBloco.get(id) ?? 0]?.centro ?? [0, 0, 0];

/** Ordem de subida do protótipo: de trás para a frente do isométrico (x + w + y + d), 0 a 1. */
function atrasos(): number[] {
  const chave = (i: number) => {
    const b = ARQ[i];
    return b ? b.x + b.w + b.y + b.d : 0;
  };
  const ordem = ARQ.map((_, i) => i).sort((a, b) => chave(a) - chave(b));
  return ARQ.map((_, i) => ordem.indexOf(i) / Math.max(1, ARQ.length - 1));
}

function geometriaDosBlocos(atraso: readonly number[]): { faces: THREE.BufferGeometry; arestas: THREE.BufferGeometry } {
  const posicoes: number[] = [];
  const cores: number[] = [];
  const atrasosDosVertices: number[] = [];
  const indices: number[] = [];
  const arestas: number[] = [];
  const coresDasArestas: number[] = [];
  const atrasosDasArestas: number[] = [];
  blocos.forEach((b, i) => {
    const bloco = ARQ[i];
    if (!bloco) return;
    const caixa = new THREE.BoxGeometry(b.largura, b.altura, b.profundidade);
    caixa.translate(b.centro[0], b.altura / 2, b.centro[2]);
    const base = posicoes.length / 3;
    const p = caixa.getAttribute('position');
    const n = caixa.getAttribute('normal');
    const tons = TOM_DAS_FACES.map((f) => tom(bloco.cor, f));
    for (let v = 0; v < p.count; v++) {
      posicoes.push(p.getX(v), p.getY(v), p.getZ(v));
      const face = n.getX(v) > 0.5 ? 0 : n.getX(v) < -0.5 ? 1 : n.getY(v) > 0.5 ? 2 : n.getY(v) < -0.5 ? 3 : n.getZ(v) > 0.5 ? 4 : 5;
      cores.push(...(tons[face] ?? [0, 0, 0]));
      atrasosDosVertices.push(atraso[i] ?? 0);
    }
    const indice = caixa.getIndex();
    if (indice) for (let k = 0; k < indice.count; k++) indices.push(base + indice.getX(k));
    caixa.dispose();
    const x = [b.centro[0] - b.largura / 2, b.centro[0] + b.largura / 2];
    const y = [0, b.altura];
    const z = [b.centro[2] - b.profundidade / 2, b.centro[2] + b.profundidade / 2];
    const canto = (c: number): Vetor => [x[c & 1] ?? 0, y[(c >> 1) & 1] ?? 0, z[(c >> 2) & 1] ?? 0];
    const corDaAresta = tom(bloco.cor, 0.35);
    for (let c = 0; c < 8; c++) {
      for (const bit of [1, 2, 4]) {
        if (c & bit) continue;
        arestas.push(...canto(c), ...canto(c | bit));
        coresDasArestas.push(...corDaAresta, ...corDaAresta);
        atrasosDasArestas.push(atraso[i] ?? 0, atraso[i] ?? 0);
      }
    }
  });
  const faces = new THREE.BufferGeometry();
  faces.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  faces.setAttribute('aCor', new THREE.Float32BufferAttribute(cores, 3));
  faces.setAttribute('aAtraso', new THREE.Float32BufferAttribute(atrasosDosVertices, 1));
  faces.setIndex(indices);
  const linhas = new THREE.BufferGeometry();
  linhas.setAttribute('position', new THREE.Float32BufferAttribute(arestas, 3));
  linhas.setAttribute('aCor', new THREE.Float32BufferAttribute(coresDasArestas, 3));
  linhas.setAttribute('aAtraso', new THREE.Float32BufferAttribute(atrasosDasArestas, 1));
  return { faces, arestas: linhas };
}

/** Grade do chão do protótipo (x de -2 a 22 e y de -5 a 10, de 2 em 2), esmaecendo do centro para fora. */
function geometriaDaGrade(): THREE.BufferGeometry {
  const [cx, cz] = CENTRO_DO_CHAO;
  const ponto = (x: number, z: number): Vetor => [(x - cx) * ESCALA_DO_CHAO, 0.002, (z - cz) * ESCALA_DO_CHAO];
  const base = corLinear('#2a3b47');
  const posicoes: number[] = [];
  const cores: number[] = [];
  const linha = (a: Vetor, b: Vetor) => {
    for (let k = 0; k < 16; k++) {
      for (const t of [k / 16, (k + 1) / 16]) {
        const p: Vetor = [a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t];
        const f = 1 - suavizarDegrau(0, 1, (Math.hypot(p[0], p[2] * 1.25) - 3.2) / 4.4);
        posicoes.push(...p);
        cores.push(base[0] * f, base[1] * f, base[2] * f);
      }
    }
  };
  for (let i = -2; i <= 22; i += 2) linha(ponto(i, -5), ponto(i, 10));
  for (let j = -5; j <= 10; j += 2) linha(ponto(-2, j), ponto(22, j));
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  return geometria;
}

/** Cabos: uma faixa de 0,045 no chão entre os centros dos blocos; `aAo` = distância desde a origem (o traço anda nela). */
function geometriaDosCabos(): THREE.BufferGeometry {
  const posicoes: number[] = [];
  const cores: number[] = [];
  const ao: number[] = [];
  const indices: number[] = [];
  for (const [de, para, cor] of LIG) {
    const a = centroDe(de);
    const b = centroDe(para);
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const comprimento = Math.hypot(dx, dz) || 1;
    const lx = (-dz / comprimento) * 0.0225;
    const lz = (dx / comprimento) * 0.0225;
    const base = posicoes.length / 3;
    posicoes.push(a[0] + lx, ALTURA_DO_CABO, a[2] + lz, a[0] - lx, ALTURA_DO_CABO, a[2] - lz);
    posicoes.push(b[0] + lx, ALTURA_DO_CABO, b[2] + lz, b[0] - lx, ALTURA_DO_CABO, b[2] - lz);
    const c = corLinear(cor);
    for (let k = 0; k < 4; k++) cores.push(...c);
    ao.push(0, 0, comprimento, comprimento);
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('aCor', new THREE.Float32BufferAttribute(cores, 3));
  geometria.setAttribute('aAo', new THREE.Float32BufferAttribute(ao, 1));
  geometria.setIndex(indices);
  return geometria;
}

/** Pacotes do protótipo: 3 por cabo, andando no sentido da mensagem, um pouco acima do chão. */
function geometriaDosPacotes(): THREE.BufferGeometry {
  const rnd = criarAleatorio(SEMENTE + 14);
  const total = LIG.length * PACOTES_POR_CABO;
  const origens = new Float32Array(total * 3);
  const destinos = new Float32Array(total * 3);
  const cores = new Float32Array(total * 3);
  const movimento = new Float32Array(total * 3);
  for (let k = 0; k < total; k++) {
    const cabo = LIG[k % LIG.length];
    if (!cabo) continue;
    const a = centroDe(cabo[0]);
    const b = centroDe(cabo[1]);
    origens.set([a[0], ALTURA_DOS_PACOTES, a[2]], k * 3);
    destinos.set([b[0], ALTURA_DOS_PACOTES, b[2]], k * 3);
    const c = corLinear(cabo[2]);
    cores.set([c[0] + (1 - c[0]) * 0.25, c[1] + (1 - c[1]) * 0.25, c[2] + (1 - c[2]) * 0.25], k * 3);
    movimento.set([0.3 + rnd() * 0.12, Math.floor(k / LIG.length) / PACOTES_POR_CABO + rnd() * 0.08, 4.6 + rnd() * 1.2], k * 3);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.BufferAttribute(origens, 3));
  geometria.setAttribute('aDestino', new THREE.BufferAttribute(destinos, 3));
  geometria.setAttribute('aCor', new THREE.BufferAttribute(cores, 3));
  geometria.setAttribute('aMovimento', new THREE.BufferAttribute(movimento, 3));
  return geometria;
}

interface Placa {
  rotulo: Rotulo;
  sub: HTMLSpanElement;
  haste: HTMLSpanElement;
  topo: Vetor;
  acima: Vetor;
  largura: number;
  altura: number;
  alturaDaHaste: string;
  /** Tempo (s) desde quando a placa apagada está livre para acender; -1 se não está. */
  livreDesde: number;
  /** Folga (px) da placa apagada até o texto da página no quadro anterior; -1 se não medida. */
  folgaAnterior: number;
  /** Índice em `POUSOS` onde a placa pousou no quadro anterior (ela só troca se esse deixar de estar livre). */
  pouso: number;
  /** Lado da haste aplicado ao elemento: para cima (placa acima do bloco) ou para baixo (placa embaixo dele). */
  embaixo: boolean;
  ponta: HTMLSpanElement;
}

/**
 * Onde a placa pode pousar, em ordem de preferência: acima do bloco, suspensa mais alto em degraus de 36 px (haste
 * mais longa), embaixo dele (`BAIXO`) ou sobre ele, sem haste (`SOBRE`; também o último recurso quando nenhum outro
 * pouso está livre), sem cruzar outro bloco nem outra placa.
 */
const BAIXO = -1;
const SOBRE = -2;
const POUSOS = [0, 36, 72, BAIXO, SOBRE, 108, 144];
const AFASTAMENTO_DE_BAIXO = 18;
/** Folgas (px) da placa até o retângulo do bloco (que é maior que a silhueta) e até outra placa. */
const FOLGA_DO_BLOCO = 2;
const FOLGA_ENTRE_PLACAS = 4;

/** Placa com haste (`aria-hidden`) do protótipo: nome e subtítulo numa caixa, haste até o topo do bloco. */
function criarPlaca(camada: HTMLElement, i: number, ingles: boolean): Placa | null {
  const bloco = ARQ[i];
  const b = blocos[i];
  if (!bloco || !b) return null;
  const rotulo = criarRotulo(camada, bloco.nome, 'marco', [0, 0]);
  Object.assign(rotulo.elemento.style, {
    textAlign: 'center',
    background: '#080c10d6',
    border: `1px solid ${bloco.cor}61`,
    textShadow: 'none',
    fontStretch: '100%',
    letterSpacing: '0',
    color: 'var(--ink)',
  });
  const sub = document.createElement('span');
  const numeroNaPagina = bloco.vivo ? (document.querySelector(`[data-numero="${bloco.vivo.chave}"]`)?.textContent ?? null) : null;
  for (const peca of subtituloDaPlaca(bloco, ingles ? 'en' : 'pt', numeroNaPagina)) {
    if (!peca.chave) {
      sub.append(peca.texto);
      continue;
    }
    const numero = document.createElement('span');
    numero.dataset.numero = peca.chave;
    numero.textContent = peca.texto;
    sub.append(numero);
  }
  Object.assign(sub.style, { display: 'block', marginTop: '1px', font: '400 10.5px/1.2 var(--mono)', color: bloco.cor });
  const haste = document.createElement('span');
  Object.assign(haste.style, {
    position: 'absolute',
    left: '50%',
    top: '100%',
    width: '1px',
    height: '24px',
    background: `${bloco.cor}99`,
  });
  const ponta = document.createElement('span');
  Object.assign(ponta.style, {
    position: 'absolute',
    left: '-2px',
    bottom: '-2.5px',
    width: '5px',
    height: '5px',
    borderRadius: '50%',
    background: bloco.cor,
  });
  haste.appendChild(ponta);
  rotulo.elemento.append(sub, haste);
  return {
    rotulo,
    sub,
    haste,
    topo: [b.centro[0], b.altura, b.centro[2]],
    acima: [b.centro[0], b.altura + 0.3 + (0.42 * (b.largura + b.profundidade)) / 2, b.centro[2]],
    largura: 0,
    altura: 0,
    alturaDaHaste: '24px',
    livreDesde: -1,
    folgaAnterior: -1,
    pouso: 0,
    embaixo: false,
    ponta,
  };
}

/** Vira a haste da placa: sai do rodapé dela (placa acima do bloco) ou do topo (placa embaixo dele). */
function virarHaste(placa: Placa, embaixo: boolean): void {
  if (placa.embaixo === embaixo) return;
  placa.embaixo = embaixo;
  Object.assign(placa.haste.style, embaixo ? { top: 'auto', bottom: '100%' } : { top: '100%', bottom: 'auto' });
  Object.assign(placa.ponta.style, embaixo ? { top: '-2.5px', bottom: 'auto' } : { top: 'auto', bottom: '-2.5px' });
}

/** Opacidade (texto CSS) das placas no aquecimento: pinta, mas não se vê sobre o fundo. */
const OPACIDADE_DO_AQUECIMENTO = '0.01';

/**
 * Pinta as placas uma vez, quase transparentes, e devolve a função que as apaga de novo. A primeira pintura das
 * caixas arredondadas custa ~100 ms à GPU (medido: some sem `border-radius`); aquecidas com a abertura parada, o
 * custo não cai no quadro em que o sólido aparece, no meio da rolagem.
 */
function aquecerPlacas(placas: readonly Placa[]): () => void {
  for (const placa of placas) if (placa.rotulo.opacidade === '0') placa.rotulo.elemento.style.opacity = OPACIDADE_DO_AQUECIMENTO;
  return () => {
    for (const placa of placas) {
      if (placa.rotulo.opacidade === '0' && placa.rotulo.elemento.style.opacity === OPACIDADE_DO_AQUECIMENTO) {
        placa.rotulo.elemento.style.opacity = '0';
      }
    }
  };
}

/** Camada e placas dos 8 blocos; se algo falhar, remove a camada antes de lançar. */
function montarPlacas(ingles: boolean): { camada: HTMLDivElement; placas: Placa[] } {
  const camada = criarCamadaDeRotulos();
  try {
    const placas = ARQ.flatMap((_, i) => {
      const placa = criarPlaca(camada, i, ingles);
      return placa ? [placa] : [];
    });
    return { camada, placas };
  } catch (erro) {
    camada.remove();
    throw erro;
  }
}

function estiloDaPlaca(placa: Placa, celular: boolean): void {
  Object.assign(placa.rotulo.elemento.style, {
    padding: celular ? '2px 6px 3px' : '6px 10px 7px',
    borderRadius: celular ? '5px' : '7px',
    fontSize: celular ? '11.5px' : '14px',
  });
  placa.sub.style.display = celular ? 'none' : 'block';
  placa.largura = 0;
  placa.altura = 0;
}

/**
 * Bit: o diagrama isométrico de arquitetura do perfil, sólido. As partículas da nebulosa pousam nas faces e nos
 * cabos (forma registrada) e apagam quando o sólido sobe; os blocos sobem em sequência pelo peso do capítulo
 * (degrau de 0,82 a 0,99), com a grade do chão, os cabos tracejados e as placas. Os pacotes andam nos cabos desde
 * o meio da entrada. A câmera é isométrica, de longe (45), e gira com a fração lida suavizada (como o `fs` do
 * protótipo: um salto de rolagem não vira corte); o zoom do desktop vem do `ENQUADRAMENTO_DESKTOP`.
 */
export const capitulo: Capitulo = {
  id: 'bit',
  async montar(palco: Palco): Promise<CenaDoCapitulo> {
    const grupo = new THREE.Group();
    grupo.visible = false;
    const solidos = new THREE.Group();
    const u = {
      solido: { value: 0 },
      tempo: { value: 0 },
      fade: { value: 0 },
      intro: { value: 0 },
      pix: { value: 1 },
      visivel: { value: 0 },
    };

    const atraso = atrasos();
    const { faces, arestas } = geometriaDosBlocos(atraso);
    const materialDosBlocos = new THREE.ShaderMaterial({
      uniforms: { uSolido: u.solido, ...palco.veu },
      vertexShader: VERTICE_DO_SOLIDO,
      fragmentShader: FRAGMENTO_DO_BLOCO,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const materialDasArestas = new THREE.ShaderMaterial({
      uniforms: { uSolido: u.solido, ...palco.veu },
      vertexShader: VERTICE_DO_SOLIDO,
      fragmentShader: FRAGMENTO_DA_ARESTA,
      transparent: true,
      depthWrite: false,
    });
    const grade = geometriaDaGrade();
    const materialDaGrade = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
    const cabos = geometriaDosCabos();
    const materialDosCabos = new THREE.ShaderMaterial({
      uniforms: { uTempo: u.tempo, uFade: u.fade, ...palco.veu },
      vertexShader: VERTICE_DO_CABO,
      fragmentShader: FRAGMENTO_DO_CABO,
    });
    const pacotes = geometriaDosPacotes();
    const materialDosPacotes = new THREE.ShaderMaterial({
      uniforms: { uTempo: u.tempo, uIntro: u.intro, uPix: u.pix, uVisivel: u.visivel, ...palco.veu },
      vertexShader: VERTICE_DO_PULSO,
      fragmentShader: FRAGMENTO_DO_PONTO,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const objetoDosPacotes = new THREE.Points(pacotes, materialDosPacotes);
    for (const objeto of [
      new THREE.LineSegments(grade, materialDaGrade),
      new THREE.Mesh(cabos, materialDosCabos),
      new THREE.Mesh(faces, materialDosBlocos),
      new THREE.LineSegments(arestas, materialDasArestas),
    ]) {
      objeto.frustumCulled = false;
      solidos.add(objeto);
    }
    objetoDosPacotes.frustumCulled = false;
    grupo.add(solidos, objetoDosPacotes);
    const liberar = () => {
      for (const geometria of [faces, arestas, grade, cabos, pacotes]) geometria.dispose();
      for (const material of [materialDosBlocos, materialDasArestas, materialDaGrade, materialDosCabos, materialDosPacotes]) {
        material.dispose();
      }
    };

    let rotulos: { camada: HTMLDivElement; placas: Placa[] };
    palco.cena.add(grupo);
    try {
      await precompilar(palco, grupo);
      rotulos = montarPlacas(document.documentElement.lang.startsWith('en'));
    } catch (erro) {
      palco.cena.remove(grupo);
      liberar();
      throw erro;
    }
    const { camada, placas } = rotulos;
    let celularDasPlacas = palco.celular;
    for (const placa of placas) estiloDaPlaca(placa, celularDasPlacas);
    const secao = document.getElementById('bit');
    let vizinhas: (HTMLElement | null)[] | null = null;
    const cabecalho = document.querySelector('body > header');
    const acimaDaJanela: CaixaNaTela = { left: -LONGE, top: -LONGE, right: LONGE, bottom: 0 };
    const aDireita: CaixaNaTela = { left: 0, top: -LONGE, right: LONGE, bottom: LONGE };
    const abaixo: CaixaNaTela = { left: -LONGE, top: 0, right: LONGE, bottom: LONGE };
    const moldura = [acimaDaJanela, aDireita, abaixo, { left: -LONGE, top: -LONGE, right: 0, bottom: LONGE }];
    let chaveDaMoldura = '';
    const tela = { x: 0, y: 0, ok: false };
    const cantos = blocos.map((b): Vetor[] =>
      Array.from({ length: 8 }, (_, c): Vetor => [
        b.centro[0] + (c & 1 ? 0.5 : -0.5) * b.largura,
        c & 2 ? b.altura : 0,
        b.centro[2] + (c & 4 ? 0.5 : -0.5) * b.profundidade,
      ]),
    );
    const novaCaixa = (): CaixaNaTela => ({ left: 0, top: 0, right: 0, bottom: 0 });
    const caixasDosBlocos = blocos.map(novaCaixa);
    const pousoDaPlaca = blocos.map(novaCaixa);
    const candidatos = POUSOS.map(novaCaixa);
    const outrosBlocos: CaixaNaTela[] = [];
    const pousadas: CaixaNaTela[] = [];
    /** Retângulo na tela (px) do bloco `i`: o envelope dos 8 cantos projetados, que as placas dos outros não cobrem. */
    const medirBloco = (i: number, camera: THREE.Camera) => {
      const caixa = caixasDosBlocos[i];
      if (!caixa) return;
      caixa.left = Infinity;
      caixa.top = Infinity;
      caixa.right = -Infinity;
      caixa.bottom = -Infinity;
      for (const canto of cantos[i] ?? []) {
        projetar(canto, camera, tela, matrizDaParalaxe);
        caixa.left = Math.min(caixa.left, tela.x);
        caixa.right = Math.max(caixa.right, tela.x);
        caixa.top = Math.min(caixa.top, tela.y);
        caixa.bottom = Math.max(caixa.bottom, tela.y);
      }
    };
    const daPagina: CaixaNaTela[] = [];
    const texto: CaixaNaTela[] = [];
    const grupos: GrupoDeObstaculos[] = [
      { caixas: outrosBlocos, folga: FOLGA_DO_BLOCO },
      { caixas: pousadas, folga: FOLGA_ENTRE_PLACAS },
      { caixas: daPagina, folga: FOLGA_DO_TEXTO + MARGEM_PARA_REACENDER },
      { caixas: moldura, folga: FOLGA_DO_TEXTO },
    ];
    let tempoAtual = 0;
    let opacidadeAnterior = 0;

    const descartar = () => {
      palco.cena.remove(grupo);
      liberar();
      camada.remove();
    };

    const nebulosa = nebulosaMontada();
    if (nebulosa) {
      try {
        const forma = gerarBit(nebulosa.total, SEMENTE + 13);
        nebulosa.registrarForma('bit', forma.posicoes, forma.cores);
      } catch (erro) {
        console.warn('3D bit: a forma do diagrama não entrou na nebulosa; o sólido segue sem ela.', erro instanceof Error ? erro.message : String(erro));
      }
    }

    const discord = centroDe('discord');
    const pwa = centroDe('pwa');
    const noDesktop: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };
    const noCelular: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3(), zoom: ZOOM_NO_CELULAR };
    let pesoAtual = 0;
    let solidoAtual = 0;
    let placasAcesas = false;
    let fracaoDoQuadro = 0;
    let fracaoSuave = 0;
    let fimDoAquecimento = -1;
    let apagarAquecimento: (() => void) | null = null;

    return {
      solida: true,
      camera(fracao) {
        const f = fracao === fracaoDoQuadro ? fracaoSuave : fracao;
        const visao = palco.celular ? noCelular : noDesktop;
        if (palco.celular) {
          const t = 0.15 + 0.7 * f;
          visao.alvo.set(discord[0] + (pwa[0] - discord[0]) * t, ALTURA_DO_ALVO_NO_CELULAR, discord[2] + (pwa[2] - discord[2]) * t);
        } else visao.alvo.copy(ALVO_DESKTOP);
        const recuo = palco.celular ? 1 : Math.max(1, ASPECTO_DE_REFERENCIA / palco.camera.aspect);
        visao.posicao
          .copy(ISO)
          .applyAxisAngle(EIXO_Y, (f - 0.5) * 0.28)
          .multiplyScalar(DISTANCIA * recuo)
          .add(visao.alvo);
        return visao;
      },
      atualizar(peso, tempo, dt, quadro) {
        if (fimDoAquecimento < 0 && tempo > DURACAO_DA_CHEGADA) {
          apagarAquecimento = aquecerPlacas(placas);
          fimDoAquecimento = tempo + 0.5;
        } else if (apagarAquecimento && tempo >= fimDoAquecimento) {
          apagarAquecimento();
          apagarAquecimento = null;
        }
        tempoAtual = tempo;
        const k = quadro.ids.indexOf('bit');
        fracaoDoQuadro = k === quadro.indice ? quadro.fracao : k < quadro.indice ? 1 : 0;
        fracaoSuave = peso > 0 && pesoAtual > 0 ? suavizar(fracaoSuave, fracaoDoQuadro, dt) : fracaoDoQuadro;
        pesoAtual = peso;
        grupo.visible = peso > 0.001;
        grupo.rotation.copy(rotacaoDaParalaxe);
        solidoAtual = suavizarDegrau(0.82, 0.99, peso);
        if (!grupo.visible) return;
        solidos.visible = solidoAtual > 0.001;
        u.solido.value = solidoAtual;
        u.fade.value = solidoAtual;
        materialDaGrade.opacity = solidoAtual;
        u.tempo.value = tempo;
        u.intro.value = Math.min(1, tempo / DURACAO_DA_CHEGADA);
        u.pix.value = (palco.renderer.getPixelRatio() * window.innerHeight) / 900;
        u.visivel.value = suavizarDegrau(0.4, 0.9, peso);
        objetoDosPacotes.visible = u.visivel.value > 0.001;
      },
      aposCamera(palcoAtual, quadro) {
        const opacidade = suavizarDegrau(0.55, 0.95, pesoAtual) * suavizarDegrau(0.45, 0.95, solidoAtual);
        const saindo = opacidade < opacidadeAnterior;
        opacidadeAnterior = opacidade;
        if (opacidade <= 0 && !placasAcesas) return;
        if (palcoAtual.celular !== celularDasPlacas) {
          celularDasPlacas = palcoAtual.celular;
          for (const placa of placas) estiloDaPlaca(placa, celularDasPlacas);
        }
        placasAcesas = false;
        daPagina.length = 0;
        texto.length = 0;
        if (opacidade > 0) {
          if (!vizinhas) {
            const k = quadro.ids.indexOf('bit');
            vizinhas = [quadro.ids[k - 1], quadro.ids[k + 1]].map((id) => (id ? document.getElementById(id) : null));
          }
          for (const r of retangulosDoTexto(secao)) daPagina.push(r);
          for (const vizinha of vizinhas) for (const r of retangulosDoTexto(vizinha)) daPagina.push(r);
          for (const c of caixasDeLeitura()) daPagina.push(c);
          const chave = `${window.innerWidth}|${window.innerHeight}|${palcoAtual.celular}|${document.documentElement.dataset.painel}`;
          if (chave !== chaveDaMoldura) {
            chaveDaMoldura = chave;
            const barraFixa =
              palcoAtual.celular && cabecalho instanceof HTMLElement && getComputedStyle(cabecalho).position === 'fixed';
            acimaDaJanela.bottom = barraFixa && cabecalho ? cabecalho.getBoundingClientRect().bottom : 0;
            aDireita.left = window.innerWidth;
            abaixo.top = window.innerHeight;
          }
          for (const c of daPagina) texto.push(c);
          for (const c of moldura) texto.push(c);
        }
        for (let j = 0; j < caixasDosBlocos.length; j++) medirBloco(j, palcoAtual.camera);
        pousadas.length = 0;
        for (let i = 0; i < placas.length; i++) {
          const placa = placas[i];
          const proprio = caixasDosBlocos[i];
          if (!placa || !proprio) continue;
          if (placa.largura === 0 && opacidade > 0) {
            placa.largura = placa.rotulo.elemento.offsetWidth;
            placa.altura = placa.rotulo.elemento.offsetHeight;
          }
          projetar(placa.topo, palcoAtual.camera, tela, matrizDaParalaxe);
          const yDoTopo = tela.y;
          const topoOk = tela.ok;
          projetar(placa.acima, palcoAtual.camera, tela, matrizDaParalaxe);
          const ok = tela.ok && topoOk && placa.largura > 0;
          const x = tela.x - placa.largura / 2;
          const base = tela.y;
          outrosBlocos.length = 0;
          for (let j = 0; j < caixasDosBlocos.length; j++) if (j !== i) outrosBlocos.push(caixasDosBlocos[j] ?? proprio);
          POUSOS.forEach((degrau, k) => {
            const c = candidatos[k];
            if (!c) return;
            c.left = x;
            c.right = x + placa.largura;
            c.top =
              degrau === BAIXO
                ? proprio.bottom + AFASTAMENTO_DE_BAIXO
                : degrau === SOBRE
                  ? (proprio.top + proprio.bottom - placa.altura) / 2
                  : base - degrau - placa.altura;
            c.bottom = c.top + placa.altura;
          });
          if (ok) {
            const livre = primeiroLivre(candidatos, grupos, placa.pouso);
            placa.pouso = livre >= 0 ? livre : POUSOS.indexOf(SOBRE);
          }
          const degrau = POUSOS[placa.pouso] ?? 0;
          const embaixo = degrau === BAIXO;
          virarHaste(placa, embaixo);
          const haste = degrau === SOBRE ? 0 : embaixo ? AFASTAMENTO_DE_BAIXO : Math.max(8, yDoTopo - base + degrau);
          const alturaDaHaste = `${haste.toFixed(1)}px`;
          if (alturaDaHaste !== placa.alturaDaHaste) {
            placa.alturaDaHaste = alturaDaHaste;
            placa.haste.style.height = alturaDaHaste;
          }
          placa.rotulo.largura = placa.largura;
          placa.rotulo.altura = embaixo || degrau === SOBRE ? placa.altura : placa.altura + haste + 3;
          const y = candidatos[placa.pouso]?.top ?? base - placa.altura;
          const pedida = ok ? opacidade : 0;
          let liberada = pedida;
          if (placa.rotulo.opacidade !== '0' || pedida <= 0) {
            placa.livreDesde = -1;
            placa.folgaAnterior = -1;
          } else {
            const folga = menorFolga(x, y, placa.rotulo.largura, placa.rotulo.altura, daPagina);
            const livre = folga >= FOLGA_DO_TEXTO + MARGEM_PARA_REACENDER && folga >= placa.folgaAnterior - 0.5;
            placa.folgaAnterior = folga;
            if (!livre) placa.livreDesde = -1;
            else if (placa.livreDesde < 0) placa.livreDesde = tempoAtual;
            const esperando = tempoAtual - placa.livreDesde < ESPERA_PARA_REACENDER;
            if (!livre || esperando || saindo || pedida < PRESENCA_PARA_REACENDER) liberada = 0;
          }
          posicionar(placa.rotulo, x, y, liberada, texto);
          if (placa.rotulo.opacidade === '0') continue;
          placasAcesas = true;
          const pousada = pousoDaPlaca[i];
          const escolhido = candidatos[placa.pouso];
          if (pousada && escolhido) {
            pousada.left = escolhido.left;
            pousada.right = escolhido.right;
            pousada.top = escolhido.top - (embaixo ? haste : 0);
            pousada.bottom = escolhido.bottom + (embaixo ? 0 : haste);
            pousadas.push(pousada);
          }
        }
      },
      descartar,
    };
  },
};
