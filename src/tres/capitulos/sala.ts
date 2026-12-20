import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FICHAS, type FichaId } from '../../conteudo/ids';
import { portaoDaSala } from '../nucleo/portao-da-sala-dom';
import { suavizarDegrau } from '../nucleo/rolagem';
import type { Capitulo, CenaDoCapitulo, Palco, VisaoDaCamera } from '../nucleo/tipos';
import { criarAleatorio } from '../particulas/formas';
import { GRUPO_DO_POSTO, MAPA_DA_SALA, QUADROS_DA_SALA, type ModeloDaSala, type QuadroDaSala } from '../sala/mapa';

const COR_DO_FUNDO = '#120b08';
const EXPOSICAO = 0.98;
const BASE = new THREE.Vector3(4.1, 7.3, 12.1);
const OLHAR = new THREE.Vector3(-0.25, 1.35, -1.3);
const ENTRADA_DE_CIMA = new THREE.Vector3(1.2, 15, 3);
const DIRECAO_DO_PASSEIO = new THREE.Vector3(3.85, 5.25, 11.9).normalize();
/** Passeio do celular: alvo e distância de cada parada, percorridas conforme a rolagem atravessa a `.vista`. */
const PASSEIO: readonly (readonly [THREE.Vector3, number])[] = [
  [new THREE.Vector3(0, 1.2, -0.4), 27],
  [new THREE.Vector3(-2.6, 1.4, 0.5), 12],
  [new THREE.Vector3(-1.6, 1.5, -2.4), 11],
  [new THREE.Vector3(1.9, 1.1, -2.9), 11],
  [new THREE.Vector3(0.6, 0.5, 0.9), 11],
  [new THREE.Vector3(0, 1.2, -0.4), 27],
];
const REALCE_NO_HOVER = 1.04;

function textura(largura: number, altura: number, pintar: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const g = tela.getContext('2d');
  if (g) pintar(g, largura, altura);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function caixa(cena: THREE.Object3D, l: number, a: number, p: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const malha = new THREE.Mesh(new THREE.BoxGeometry(l, a, p), material);
  malha.position.set(x, y, z);
  malha.castShadow = true;
  malha.receiveShadow = true;
  cena.add(malha);
  return malha;
}

/** Intensidade do hemisfério: compensa o antigo mapa de ambiente (PMREM do RoomEnvironment a 0,32), que custava ~400 ms num quadro. */
const INTENSIDADE_DO_HEMISFERIO = 3.8;

/** Piso, paredes, rodapé, tapete e janela da sala, com a luz do protótipo (sol, abajur, mesa, telas). */
function montarAmbiente(cena: THREE.Scene, palco: Palco): void {
  const rnd = criarAleatorio(2026);
  const liso = (cor: string, aspereza = 0.85) => new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza });

  cena.add(new THREE.HemisphereLight('#ffe2c8', '#6e4028', INTENSIDADE_DO_HEMISFERIO));
  const sol = new THREE.DirectionalLight('#ffd6ac', 1.2);
  sol.position.set(5, 9, 8);
  sol.target.position.set(-0.5, 0, -1.5);
  cena.add(sol, sol.target);
  sol.castShadow = true;
  const mapa = palco.celular ? 1024 : 2048;
  sol.shadow.mapSize.set(mapa, mapa);
  Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sol.shadow.radius = 6;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.03;
  const ponto = (cor: string, intensidade: number, alcance: number, decaimento: number, x: number, y: number, z: number) => {
    const luz = new THREE.PointLight(cor, intensidade, alcance, decaimento);
    luz.position.set(x, y, z);
    cena.add(luz);
  };
  ponto('#ffb870', 13, 7.5, 1.4, -0.02, 2.35, -3.55);
  ponto('#ffc27a', 5, 4, 1.5, -3.3, 2.0, -3.0);
  ponto('#8fb0ff', 2.2, 3.5, 2, -2.1, 2.05, -2.75);
  ponto('#a8c0ff', 2.5, 5, 2, -3.3, 1.9, 0.6);
  ponto('#ffe4c4', 3.4, 3.4, 1.6, -0.55, 2.55, -2.55);

  const piso = textura(512, 512, (g, w) => {
    for (let i = 0; i < 8; i++) {
      const y = i * 64;
      g.fillStyle = `hsl(${20 + rnd() * 5},${34 + rnd() * 6}%,${29 + rnd() * 5}%)`;
      g.fillRect(0, y, w, 64);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(0, y + 62, w, 2);
      const x = (rnd() * w) | 0;
      g.fillRect(x, y, 2, 62);
      g.fillRect((x + w / 2) % w, y, 2, 62);
    }
  });
  piso.wrapS = THREE.RepeatWrapping;
  piso.wrapT = THREE.RepeatWrapping;
  piso.repeat.set(2, 2);
  piso.anisotropy = 8;
  caixa(cena, 8, 0.3, 8, new THREE.MeshStandardMaterial({ map: piso, roughness: 0.7 }), 0, 0, 0);
  caixa(cena, 8, 4.6, 0.3, liso('#e3bfae'), 0, 2.45, -4.15);
  caixa(cena, 0.3, 4.6, 8, liso('#d9b19f'), -4.15, 2.45, 0);
  caixa(cena, 8, 0.18, 0.06, liso('#7a4a30'), 0, 0.24, -3.98);
  caixa(cena, 0.06, 0.18, 8, liso('#7a4a30'), -3.98, 0.24, 0);

  const trama = textura(512, 384, (g, w, h) => {
    g.fillStyle = '#9c8a7a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#b9a796';
    g.fillRect(18, 18, w - 36, h - 36);
    g.lineWidth = 26;
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = i % 2 ? 'rgba(140,124,110,.6)' : 'rgba(214,202,188,.55)';
      g.beginPath();
      for (let x = 18; x <= w - 18; x += 8) {
        const y = 40 + i * 58 + Math.sin(x * 0.018 + i) * 20;
        if (x === 18) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
  const tapete = caixa(cena, 4.2, 0.03, 3, new THREE.MeshStandardMaterial({ map: trama, roughness: 1 }), 0.45, 0.17, 0.85);
  tapete.castShadow = false;

  const ceu = textura(768, 400, (g, w, h) => {
    const degrade = g.createLinearGradient(0, 0, 0, h);
    degrade.addColorStop(0, '#0d1736');
    degrade.addColorStop(0.62, '#2a2c5c');
    degrade.addColorStop(1, '#3b2f55');
    g.fillStyle = degrade;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${rnd() * 0.7})`;
      g.fillRect(rnd() * w, rnd() * h * 0.45, 1.4, 1.4);
    }
    for (let x = 0; x < w; ) {
      const larg = 14 + rnd() * 30;
      const alt = 20 + rnd() * 70;
      g.fillStyle = `hsl(235,30%,${10 + rnd() * 8}%)`;
      g.fillRect(x, h - alt, larg, alt);
      for (let j = 0; j < alt / 7; j++) {
        for (let k = 0; k < larg / 6; k++) {
          if (rnd() < 0.45) {
            g.fillStyle = rnd() < 0.75 ? '#ffd28a' : '#fff2d0';
            g.fillRect(x + 2 + k * 6, h - alt + 3 + j * 7, 2.4, 2.6);
          }
        }
      }
      x += larg + 2;
    }
  });
  const janela = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.75), new THREE.MeshBasicMaterial({ map: ceu }));
  janela.position.set(2.25, 2.85, -3.99);
  cena.add(janela);
  const moldura = liso('#5b5a63');
  caixa(cena, 3.3, 0.12, 0.14, moldura, 2.25, 3.78, -3.95);
  caixa(cena, 3.3, 0.12, 0.14, moldura, 2.25, 1.92, -3.95);
  caixa(cena, 0.12, 1.98, 0.14, moldura, 0.66, 2.85, -3.95);
  caixa(cena, 0.12, 1.98, 0.14, moldura, 3.84, 2.85, -3.95);
  caixa(cena, 0.07, 1.75, 0.1, moldura, 2.25, 2.85, -3.94);
}

const carregador = new GLTFLoader();
carregador.setMeshoptDecoder(MeshoptDecoder);
const carregadorDeImagem = new THREE.TextureLoader();

function ehFicha(valor: unknown): valor is FichaId {
  return FICHAS.some((id) => id === valor);
}

function fichaDoObjeto(objeto: THREE.Object3D | null): FichaId | null {
  for (let atual = objeto; atual; atual = atual.parent) {
    const marca: unknown = atual.userData['ficha'];
    if (ehFicha(marca)) return marca;
  }
  return null;
}

interface PreparoDaSala {
  /** Cena de cada modelo, na ordem de `MAPA_DA_SALA`. */
  modelos: THREE.Group[];
  /** Imagem de cada quadro, na ordem de `QUADROS_DA_SALA`. */
  imagens: THREE.Texture[];
}

let preparo: Promise<PreparoDaSala> | null = null;

/** O portão da sala barrou o visitante na última parada do mergulho: a sala tem pressa, sem esperar ociosidade. */
const comPressa = () => portaoDaSala.estado.fase === 'esperando';

async function baixarModelo(modelo: ModeloDaSala): Promise<ArrayBuffer> {
  const resposta = await fetch(`/modelos/${modelo.arquivo}.glb`, { priority: comPressa() ? 'high' : 'low' });
  if (!resposta.ok) throw new Error(`sala: o modelo ${modelo.arquivo} respondeu ${resposta.status}`);
  return resposta.arrayBuffer();
}

const ocioso = (prazo: number) =>
  new Promise<void>((resolver) => {
    if (comPressa()) resolver();
    else if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => resolver(), { timeout: prazo });
    else window.setTimeout(resolver, 0);
  });

/**
 * Baixa os modelos (rede em prioridade baixa, todos juntos) e as imagens dos quadros, e interpreta um modelo por período
 * ocioso, para não pesar nos quadros do mergulho. Com o visitante barrado no portão (`comPressa`), a rede sobe para
 * prioridade alta e as pausas ociosas somem. Uma vez só: o núcleo chama dois capítulos antes e a montagem consome o
 * resultado. Se falhar, a próxima chamada tenta de novo. Ao terminar, grava a marca de desempenho `sala-preparada`.
 */
export function preparar(): Promise<PreparoDaSala> {
  if (!preparo) {
    const pedido = (async () => {
      const imagens = Promise.all(QUADROS_DA_SALA.map((q) => carregadorDeImagem.loadAsync(q.imagem)));
      imagens.catch(() => undefined);
      const dados = await Promise.all(MAPA_DA_SALA.map(baixarModelo));
      const modelos: THREE.Group[] = [];
      for (const buffer of dados) {
        await ocioso(400);
        modelos.push((await carregador.parseAsync(buffer, '/modelos/')).scene);
      }
      const pronto = { modelos, imagens: await imagens };
      performance.mark('sala-preparada');
      return pronto;
    })();
    preparo = pedido;
    pedido.catch(() => {
      if (preparo === pedido) preparo = null;
    });
  }
  return preparo;
}

/** Solta o cache do preparo (a queda do 3D entre o preparo e a montagem o deixaria preso). */
export function soltarPreparo(): void {
  preparo = null;
}

function vestirModelo(modelo: ModeloDaSala, cena: THREE.Group | undefined): THREE.Group {
  if (!cena) throw new Error(`sala: o preparo não trouxe o modelo ${modelo.arquivo}`);
  const envoltorio = new THREE.Group();
  cena.scale.setScalar(modelo.escala);
  cena.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    m.castShadow = true;
    m.receiveShadow = true;
    if (modelo.ficha) m.userData.ficha = modelo.ficha;
    const [r, g, b] = modelo.tinta ?? [];
    if (r !== undefined && g !== undefined && b !== undefined && m.material instanceof THREE.MeshStandardMaterial) {
      m.material.color.setRGB(r, g, b);
    }
  });
  envoltorio.add(cena);
  envoltorio.position.set(...modelo.posicao);
  envoltorio.rotation.y = modelo.giro;
  return envoltorio;
}

const MOLDURA_DO_QUADRO = 0.035;
const PROFUNDIDADE_DA_MOLDURA = 0.04;
const RETRATO_TOMBO = 0.14;
const RETRATO_GIRO = 0.6;

const AMOSTRAS_DO_TAMPO = 41;
const TOLERANCIA_DO_TAMPO = 0.012;
const RAIOS_POR_PAUSA = 4;

/**
 * Ponto do tampo do modelo sem nada por cima: do bounding box vêm a faixa e a altura de partida, e raios para baixo,
 * ao longo do maior comprimento, medem a altura de cada amostra; vale um ponto da maior sequência na altura mais baixa
 * (a madeira nua, não o que está apoiado nela), um pouco antes do meio para não colar no objeto vizinho. Os raios
 * custam ~80 ms juntos: saem de `RAIOS_POR_PAUSA` em `RAIOS_POR_PAUSA`, um lote por período ocioso (no máximo 50 ms de
 * espera por lote, para não atrasar a montagem enquanto a página rola; sem pausa com o visitante barrado no portão).
 */
async function vaoLivreDoTampo(modelo: THREE.Object3D): Promise<THREE.Vector3> {
  const caixaDoModelo = new THREE.Box3().setFromObject(modelo);
  const tamanho = caixaDoModelo.getSize(new THREE.Vector3());
  const centro = caixaDoModelo.getCenter(new THREE.Vector3());
  const aoLongoDeX = tamanho.x > tamanho.z;
  const raio = new THREE.Raycaster();
  const baixo = new THREE.Vector3(0, -1, 0);
  const amostras: { x: number; z: number; y: number }[] = [];
  for (let i = 0; i < AMOSTRAS_DO_TAMPO; i++) {
    if (i % RAIOS_POR_PAUSA === 0) await ocioso(50);
    const t = (i / (AMOSTRAS_DO_TAMPO - 1) - 0.5) * 0.9;
    const x = aoLongoDeX ? centro.x + t * tamanho.x : centro.x;
    const z = aoLongoDeX ? centro.z : centro.z + t * tamanho.z;
    raio.set(new THREE.Vector3(x, caixaDoModelo.max.y + 1, z), baixo);
    const acerto = raio.intersectObject(modelo, true)[0];
    if (acerto) amostras.push({ x, z, y: acerto.point.y });
  }
  if (amostras.length === 0) return new THREE.Vector3(centro.x, caixaDoModelo.max.y, centro.z);
  const minimo = Math.min(...amostras.map((a) => a.y));
  let melhor: number[] = [];
  let atual: number[] = [];
  amostras.forEach((a, i) => {
    if (a.y - minimo <= TOLERANCIA_DO_TAMPO) {
      atual.push(i);
      if (atual.length > melhor.length) melhor = [...atual];
    } else atual = [];
  });
  const meio = amostras[melhor[Math.floor(melhor.length * 0.4)] ?? 0];
  return new THREE.Vector3(meio?.x ?? centro.x, minimo, meio?.z ?? centro.z);
}

/**
 * Quadro de parede ou porta-retrato de mesa: moldura fina de madeira escura e a foto em plano, sem animação. O grupo
 * leva `userData.ficha`; a origem é o centro (quadro) ou a base (retrato), de modo que o realce cresce a partir dela.
 */
function montarQuadro(quadro: QuadroDaSala, imagem: THREE.Texture | undefined, madeira: THREE.Material): THREE.Group {
  if (!imagem) throw new Error(`sala: o preparo não trouxe a imagem ${quadro.imagem}`);
  imagem.colorSpace = THREE.SRGBColorSpace;
  imagem.anisotropy = 8;
  const grupo = new THREE.Group();
  const larguraTotal = quadro.largura + MOLDURA_DO_QUADRO * 2;
  const alturaTotal = quadro.altura + MOLDURA_DO_QUADRO * 2;
  const moldura = new THREE.Mesh(new THREE.BoxGeometry(larguraTotal, alturaTotal, PROFUNDIDADE_DA_MOLDURA), madeira);
  const foto = new THREE.Mesh(
    new THREE.PlaneGeometry(quadro.largura, quadro.altura),
    new THREE.MeshStandardMaterial({ map: imagem, emissiveMap: imagem, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.7 }),
  );
  foto.position.z = PROFUNDIDADE_DA_MOLDURA / 2 + 0.001;
  moldura.castShadow = true;
  grupo.add(moldura, foto);
  grupo.userData.ficha = quadro.ficha;
  if (quadro.tipo === 'retrato') {
    grupo.rotation.order = 'YXZ';
    moldura.position.y = alturaTotal / 2;
    foto.position.y = alturaTotal / 2;
  }
  return grupo;
}

const proximoQuadro = () => new Promise<void>((resolver) => requestAnimationFrame(() => resolver()));

/** Texturas dos materiais da cena, sem repetição: sobem para a GPU uma por quadro na montagem. */
function texturasDaCena(raiz: THREE.Object3D): THREE.Texture[] {
  const texturas = new Set<THREE.Texture>();
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const materiais: unknown = o.material;
    for (const material of Array.isArray(materiais) ? materiais : [materiais]) {
      if (!(material instanceof THREE.Material)) continue;
      for (const valor of Object.values(material)) if (valor instanceof THREE.Texture) texturas.add(valor);
    }
  });
  return [...texturas];
}

/**
 * O `compileAsync` não compila os materiais de profundidade das sombras: sem este desenho, eles compilam no primeiro
 * quadro em que a sala domina. Desenha a cena uma vez na variante da tela (tone mapping ACES), sem corte por
 * frustum, recortado a 1 px (as sombras têm alvo próprio e não são recortadas).
 */
function aquecerSombras(renderer: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.PerspectiveCamera): void {
  const cortes: [THREE.Object3D, boolean][] = [];
  cena.traverse((o) => {
    cortes.push([o, o.frustumCulled]);
    o.frustumCulled = false;
  });
  const tom = renderer.toneMapping;
  const recorte = renderer.getScissorTest();
  const area = renderer.getScissor(new THREE.Vector4());
  camera.position.copy(BASE);
  camera.lookAt(OLHAR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, 1, 1);
  try {
    renderer.render(cena, camera);
  } finally {
    renderer.setScissor(area.x, area.y, area.z, area.w);
    renderer.setScissorTest(recorte);
    renderer.toneMapping = tom;
    for (const [o, corte] of cortes) o.frustumCulled = corte;
  }
}

function liberar(raiz: THREE.Object3D): void {
  const texturas = new Set<THREE.Texture>();
  raiz.traverse((o) => {
    if (o instanceof THREE.DirectionalLight) o.shadow.dispose();
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const materiais: unknown = o.material;
    for (const material of Array.isArray(materiais) ? materiais : [materiais]) {
      if (!(material instanceof THREE.Material)) continue;
      for (const valor of Object.values(material)) if (valor instanceof THREE.Texture) texturas.add(valor);
      material.dispose();
    }
  });
  for (const t of texturas) t.dispose();
}

/**
 * Sala: a cena própria do cômodo, com os 9 modelos estáticos na disposição do protótipo, desenhada no lugar do
 * composer enquanto a seção domina (tone mapping ACES só nesse desenho). Os modelos e as imagens dos quadros vêm do
 * `preparar`, que o núcleo chama dois capítulos antes; a montagem consome o preparo (ou o inicia, se ainda não houve). Clique ou toque na área `.vista` da
 * seção, ou no fundo da própria seção (a cena ocupa a largura toda, inclusive sob a coluna do texto), abre a ficha (`<dialog id="ficha-<id>">`) do personagem sob o ponteiro.
 */
export const capitulo: Capitulo = {
  id: 'sala',
  async montar(palco: Palco): Promise<CenaDoCapitulo> {
    const cena = new THREE.Scene();
    cena.background = new THREE.Color(COR_DO_FUNDO);
    cena.fog = new THREE.Fog(COR_DO_FUNDO, 20, 44);
    const camera = new THREE.PerspectiveCamera(palco.celular ? 50 : 32, 1, 0.1, 100);
    const alvos = new THREE.Group();
    const posto = new THREE.Group();
    posto.position.set(...GRUPO_DO_POSTO.posicao);
    posto.rotation.y = GRUPO_DO_POSTO.giro;
    cena.add(alvos, posto);

    let modelos: THREE.Group[] = [];
    let quadros: THREE.Group[] = [];
    try {
      const madeira = new THREE.MeshStandardMaterial({ color: '#2b1a10', roughness: 0.6 });
      const baixando = preparar();
      baixando.catch(() => undefined);
      await proximoQuadro();
      montarAmbiente(cena, palco);
      await proximoQuadro();
      const pronto = await baixando;
      if (preparo === baixando) preparo = null;
      modelos = MAPA_DA_SALA.map((m, i) => vestirModelo(m, pronto.modelos[i]));
      MAPA_DA_SALA.forEach((m, i) => {
        const objeto = modelos[i];
        if (!objeto) return;
        if (m.grupo === 'posto') posto.add(objeto);
        else alvos.add(objeto);
      });
      quadros = QUADROS_DA_SALA.map((q, i) => montarQuadro(q, pronto.imagens[i], madeira));
      await proximoQuadro();
      cena.updateMatrixWorld(true);
      for (const [i, q] of QUADROS_DA_SALA.entries()) {
        const objeto = quadros[i];
        if (!objeto) continue;
        const [dx, dy, dz] = q.posicao;
        if (q.tipo === 'retrato') {
          const indice = MAPA_DA_SALA.findIndex((m) => m.arquivo === q.sobre);
          const base = modelos[indice];
          if (!base) continue;
          const ponto = await vaoLivreDoTampo(base);
          objeto.position.set(ponto.x + dx, ponto.y + dy, ponto.z + dz);
          objeto.rotation.set(-RETRATO_TOMBO, RETRATO_GIRO, 0);
        } else {
          objeto.position.set(dx, dy, dz);
        }
        alvos.add(objeto);
      }
      palco.renderer.shadowMap.enabled = true;
      const anterior = palco.renderer.toneMapping;
      palco.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      try {
        await palco.renderer.compileAsync(cena, camera);
      } finally {
        palco.renderer.toneMapping = anterior;
      }
      for (const t of texturasDaCena(cena)) {
        palco.renderer.initTexture(t);
        await proximoQuadro();
      }
      await proximoQuadro();
      aquecerSombras(palco.renderer, cena, camera);
    } catch (erro) {
      liberar(cena);
      throw erro;
    }

    const raio = new THREE.Raycaster();
    const ponteiro = new THREE.Vector2();
    const realcados = new Map<FichaId, THREE.Group[]>();
    MAPA_DA_SALA.forEach((m, i) => {
      const objeto = modelos[i];
      if (m.ficha && objeto) realcados.set(m.ficha, [...(realcados.get(m.ficha) ?? []), objeto]);
    });
    QUADROS_DA_SALA.forEach((q, i) => {
      const objeto = quadros[i];
      if (objeto) realcados.set(q.ficha, [...(realcados.get(q.ficha) ?? []), objeto]);
    });
    const aCaminho = [...alvos.children, ...posto.children];
    let peso = 0;
    let chegada = 0;
    let fracaoDaSecao = 0;
    const vistaDaSecao = document.querySelector('#sala .vista');
    let sobre: FichaId | null = null;
    let cursorEm: HTMLElement | null = null;

    const fichaEm = (x: number, y: number): FichaId | null => {
      ponteiro.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raio.setFromCamera(ponteiro, camera);
      for (const h of raio.intersectObjects(aCaminho, true)) {
        const id = fichaDoObjeto(h.object);
        if (id) return id;
      }
      return null;
    };
    const naVista = (alvo: EventTarget | null) => {
      if (!(alvo instanceof Element)) return null;
      return alvo.closest('.vista') ?? (alvo.id === 'sala' ? alvo : null);
    };
    const aoClicar = (evento: MouseEvent) => {
      if (peso < 0.5 || !naVista(evento.target)) return;
      const id = fichaEm(evento.clientX, evento.clientY);
      if (!id) return;
      const dialogo = document.getElementById(`ficha-${id}`);
      if (dialogo instanceof HTMLDialogElement && !dialogo.open) dialogo.showModal();
    };
    const aoMover = (evento: PointerEvent) => {
      const vista = naVista(evento.target);
      if (cursorEm && cursorEm !== vista) cursorEm.style.cursor = '';
      if (peso < 0.5 || !(vista instanceof HTMLElement)) return;
      sobre = fichaEm(evento.clientX, evento.clientY);
      vista.style.cursor = sobre ? 'pointer' : '';
      cursorEm = vista;
    };
    document.addEventListener('click', aoClicar);
    document.addEventListener('pointermove', aoMover, { passive: true });

    const posicaoDaCamera = new THREE.Vector3();
    const alvoDaCamera = new THREE.Vector3();
    const neutra: VisaoDaCamera = { posicao: new THREE.Vector3(0, 0, 10), alvo: new THREE.Vector3() };

    return {
      solida: true,
      camera() {
        return neutra;
      },
      atualizar(pesoAtual, _tempo, _dt, quadro) {
        peso = pesoAtual;
        const k = quadro.ids.indexOf('sala');
        const ultima = Math.max(quadro.ids.length - 1, 0);
        chegada = k < 0 ? pesoAtual : Math.max(0, 1 - Math.abs(Math.min(ultima, Math.max(0, quadro.posicao)) - k));
        if (vistaDaSecao) {
          const caixa = vistaDaSecao.getBoundingClientRect();
          fracaoDaSecao = caixa.height > 0 ? Math.min(1, Math.max(0, (window.innerHeight / 2 - caixa.top) / caixa.height)) : 0;
        }
        for (const [id, objetos] of realcados) {
          const escala = id === sobre ? REALCE_NO_HOVER : 1;
          for (const o of objetos) o.scale.setScalar(escala);
        }
      },
      desenhar(palcoAtual) {
        const entrada = suavizarDegrau(0.5, 1, chegada);
        if (palcoAtual.celular) {
          const passo = suavizarDegrau(0.04, 0.96, fracaoDaSecao) * (PASSEIO.length - 1);
          const i = Math.min(PASSEIO.length - 2, Math.floor(passo));
          const f = suavizarDegrau(0.2, 0.8, passo - i);
          const de = PASSEIO[i];
          const para = PASSEIO[i + 1];
          if (de && para) {
            alvoDaCamera.copy(de[0]).lerp(para[0], f);
            posicaoDaCamera.copy(alvoDaCamera).addScaledVector(DIRECAO_DO_PASSEIO, de[1] + (para[1] - de[1]) * f);
          }
        } else {
          alvoDaCamera.copy(OLHAR);
          posicaoDaCamera.copy(BASE);
        }
        camera.position.copy(ENTRADA_DE_CIMA).lerp(posicaoDaCamera, entrada);
        camera.lookAt(alvoDaCamera);
        camera.aspect = palcoAtual.camera.aspect;
        camera.zoom = palcoAtual.camera.zoom;
        camera.view = palcoAtual.camera.view ? { ...palcoAtual.camera.view } : null;
        camera.updateProjectionMatrix();
        const { renderer } = palcoAtual;
        const tom = renderer.toneMapping;
        const exposicao = renderer.toneMappingExposure;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = EXPOSICAO;
        renderer.render(cena, camera);
        renderer.toneMapping = tom;
        renderer.toneMappingExposure = exposicao;
      },
      descartar() {
        document.removeEventListener('click', aoClicar);
        document.removeEventListener('pointermove', aoMover);
        liberar(cena);
      },
    };
  },
};
