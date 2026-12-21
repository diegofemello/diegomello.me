import * as THREE from 'three';
import { SUAVIDADE, suavizar } from '../nucleo/montagem';
import { DESCIDAS_DO_MERGULHO } from '../nucleo/paradas';
import { parametroNaEspera } from '../nucleo/portao-da-sala';
import { precompilar } from '../nucleo/precompilar';
import { suavizarDegrau } from '../nucleo/rolagem';
import type { Capitulo, CenaDoCapitulo, Palco, VisaoDaCamera } from '../nucleo/tipos';
import { criarAleatorio, SEMENTE, type Vetor } from '../particulas/formas';
import { ALTURA_DO_TRACO, posicaoDaLeitura, RECUO_DA_LEITURA, raioNaTelaDaEsfera } from '../particulas/leitura';
import { projetar } from '../particulas/rotulos';
import { MASCARA } from '../particulas/shaders';

/** Texturas hospedadas pelo site (NASA; origem e licença em `docs/licencas.md`). */
const TEXTURAS = {
  dia: '/texturas/terra-dia-v1.webp',
  noite: '/texturas/terra-noite-v1.webp',
  nuvens: '/texturas/terra-nuvens-v1.webp',
  sudeste: '/texturas/terra-noite-sudeste-v1.webp',
  rio: '/texturas/terra-noite-rio-v1.webp',
} as const;

type CamadaDaTerra = keyof typeof TEXTURAS;
type ImagensDaTerra = Record<CamadaDaTerra, HTMLImageElement>;

/** Recorte em graus (oeste, sul, leste, norte) como caixa de `uv` do `SphereGeometry` (x0, y0, x1, y1). */
const caixaDoRecorte = (oeste: number, sul: number, leste: number, norte: number) =>
  new THREE.Vector4((oeste + 180) / 360, (sul + 90) / 180, (leste + 180) / 360, (norte + 90) / 180);

/** Área de cada recorte das luzes noturnas (só a intensidade, em cinza): os mesmos limites pedidos à NASA. */
const RECORTE_DO_SUDESTE = caixaDoRecorte(-65, -37, -21, -9);
const RECORTE_DO_RIO = caixaDoRecorte(-44.6729, -24.4068, -41.6729, -21.4068);
/** Altitude (unidades da cena) em que as luzes de rua procedurais começam a aparecer e em que estão inteiras. */
const RUAS_DESDE = 4.6;
const RUAS_CHEIAS = 1.6;

const CENTRO = new THREE.Vector3(0, 0, -260);
const RAIO = 40;
const RAIO_DA_TERRA_KM = 6371;
const RIO: readonly [number, number] = [-22.9068, -43.1729];
const EIXO_DA_TERRA = new THREE.Vector3(0, 1, 0);
const SOL = new THREE.Vector3(-0.85, 0.25, -0.1).normalize();
/** Quanto a Terra e a dobra apagam sob o texto (véu do palco), no próprio material, como no bit. */
const APAGAR_SOB_TEXTO = '0.95';
/** Fração da descida (`d`) → parâmetro das curvas (`u`), com suavização em cada trecho: a tabela `KD` do protótipo. */
const TRECHOS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.1, 0],
  [0.24, 0.25],
  [0.44, 0.5],
  [0.6, 0.625],
  [0.69, 0.75],
  [0.76, 0.875],
  [0.82, 1],
  [1, 1],
];

/** A espera do portão da sala só desce a câmera com a rolagem na última parada do mergulho (folga de 0,02 da descida). */
const DESCIDA_DA_ESPERA = (DESCIDAS_DO_MERGULHO.at(-1) ?? 0.68) - 0.02;

/** Parâmetro das curvas da câmera para a fração `d` (0 a 1) da descida, como o `paramDive` do protótipo. */
function parametroDaDescida(d: number): number {
  for (let i = 1; i < TRECHOS.length; i++) {
    const [a0, b0] = TRECHOS[i - 1] ?? [0, 0];
    const [a1, b1] = TRECHOS[i] ?? [1, 1];
    if (d <= a1) {
      const k = a1 > a0 ? (d - a0) / (a1 - a0) : 1;
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      return b0 + (b1 - b0) * e;
    }
  }
  return 1;
}

let imagens: Promise<ImagensDaTerra> | null = null;

function baixar(url: string): Promise<HTMLImageElement> {
  const imagem = new Image();
  imagem.decoding = 'async';
  imagem.src = url;
  return imagem.decode().then(() => imagem);
}

/**
 * Baixa e decodifica as texturas da Terra uma vez só (o núcleo chama a um capítulo de distância; a montagem
 * reaproveita). Se falhar, a próxima chamada tenta de novo.
 */
export function preparar(): Promise<ImagensDaTerra> {
  if (!imagens) {
    const pedido = Promise.all([
      baixar(TEXTURAS.dia),
      baixar(TEXTURAS.noite),
      baixar(TEXTURAS.nuvens),
      baixar(TEXTURAS.sudeste),
      baixar(TEXTURAS.rio),
    ]).then(([dia, noite, nuvens, sudeste, rio]) => ({ dia, noite, nuvens, sudeste, rio }));
    imagens = pedido;
    pedido.catch(() => {
      if (imagens === pedido) imagens = null;
    });
  }
  return imagens;
}

/** Solta o cache das texturas preparadas (a queda do 3D entre o preparo e a montagem as deixaria presas). */
export function soltarImagens(): void {
  imagens = null;
}

const BICUBICA = `
vec4 cub(float v) {
  vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
  vec4 s = n * n * n;
  float x = s.x;
  float y = s.y - 4.0 * s.x;
  float z = s.z - 4.0 * s.y + 6.0 * s.x;
  return vec4(x, y, z, 6.0 - x - y - z) / 6.0;
}
vec4 bic(sampler2D t, vec2 uv) {
  vec2 ts = vec2(textureSize(t, 0));
  vec2 inv = 1.0 / ts;
  uv = uv * ts - 0.5;
  vec2 f = fract(uv);
  uv -= f;
  vec4 xc = cub(f.x);
  vec4 yc = cub(f.y);
  vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy;
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (c + vec4(xc.yw, yc.yw) / s) * inv.xxyy;
  vec4 a = texture2D(t, o.xz);
  vec4 b = texture2D(t, o.yz);
  vec4 d = texture2D(t, o.xw);
  vec4 e = texture2D(t, o.yw);
  float sx = s.x / (s.x + s.y);
  float sy = s.z / (s.z + s.w);
  return mix(mix(e, d, sx), mix(b, a, sx), sy);
}`;

const VERTICE_DA_TERRA = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vNo;
varying vec3 vW;
varying vec4 vClip;
void main() {
  vUv = uv;
  vNo = normal;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vClip = projectionMatrix * viewMatrix * w;
  gl_Position = vClip;
}`;

/** Cor da luz do sol e do ar pela altura do sol no ponto (`l`): alaranjadas no terminador. */
const COR_DO_SOL = `
vec3 corDoSol(float l) {
  return mix(vec3(1.0, 0.46, 0.22), vec3(1.0, 0.98, 0.95), smoothstep(-0.04, 0.26, l));
}
vec3 corDoAr(float l) {
  vec3 noite = mix(vec3(0.16, 0.3, 0.62), vec3(1.0, 0.45, 0.22), smoothstep(-0.42, -0.1, l));
  return mix(noite, vec3(0.3, 0.55, 1.0), smoothstep(-0.1, 0.16, l));
}`;

/**
 * Globo: de dia, o relevo com sombra das nuvens e o reflexo do sol no mar; de noite, só a luz das cidades (a parte
 * quente da textura; gelo e solo da imagem noturna são azulados e ficam de fora) sobre um luar fraco. No Sudeste e no
 * Rio entram os recortes na resolução nativa, e perto do chão a luz se quebra em pontos (`ruas`).
 */
const FRAGMENTO_DO_GLOBO = `
uniform sampler2D tDia;
uniform sampler2D tNoite;
uniform sampler2D tNuvens;
uniform sampler2D tSudeste;
uniform sampler2D tRio;
uniform vec4 uCaixaDoSudeste;
uniform vec4 uCaixaDoRio;
uniform vec3 uSol;
uniform vec3 uSolLocal;
uniform float uGiroDasNuvens;
uniform float uRuas;
uniform float uPeso;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vNo;
varying vec3 vW;
varying vec4 vClip;
${BICUBICA}
${MASCARA}
${COR_DO_SOL}
float luzDaCidade(vec3 c) {
  return c.r * smoothstep(0.0, 0.06, c.r - 0.75 * c.b);
}
float dentroDe(vec2 p, float borda) {
  vec2 d = min(p, 1.0 - p);
  return smoothstep(0.0, borda, min(d.x, d.y));
}
vec3 sorteio(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}
float ruas(vec2 p) {
  vec2 celula = floor(p);
  vec2 f = p - celula;
  float soma = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec3 s = sorteio(celula + o);
      vec2 d = o + s.xy - f;
      soma += s.z * s.z * exp(-dot(d, d) * 16.0);
    }
  }
  return soma;
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float l = dot(n, uSol);
  vec3 solo = bic(tDia, vUv).rgb;

  vec3 rumoAoSol = normalize(normalize(vNo) + uSolLocal * 0.014);
  vec2 uvDaSombra = vec2(atan(rumoAoSol.z, -rumoAoSol.x) / 6.283185, 0.5 + asin(clamp(rumoAoSol.y, -1.0, 1.0)) / 3.141593);
  float sombra = texture2D(tNuvens, uvDaSombra - vec2(uGiroDasNuvens, 0.0)).r;
  float mar = smoothstep(0.006, 0.03, solo.b - solo.r * 1.15);
  float reflexo = max(dot(n, normalize(uSol + v)), 0.0);
  float brilho = mar * (0.3 * pow(reflexo, 70.0) + 0.12 * pow(reflexo, 12.0)) * (1.0 - 0.8 * sombra);
  vec3 dia = (solo * (1.0 - 0.6 * sombra) + brilho * vec3(1.0, 0.9, 0.74)) * corDoSol(l) * smoothstep(-0.05, 0.35, l) * 0.95
    + vec3(0.012, 0.034, 0.085) * smoothstep(0.0, 0.7, l);

  float luz = luzDaCidade(bic(tNoite, vUv).rgb);
  vec2 noSudeste = (vUv - uCaixaDoSudeste.xy) / (uCaixaDoSudeste.zw - uCaixaDoSudeste.xy);
  luz = mix(luz, bic(tSudeste, clamp(noSudeste, 0.0, 1.0)).r, dentroDe(noSudeste, 0.12));
  vec2 noRio = (vUv - uCaixaDoRio.xy) / (uCaixaDoRio.zw - uCaixaDoRio.xy);
  luz = mix(luz, bic(tRio, clamp(noRio, 0.0, 1.0)).r, dentroDe(noRio, 0.15));
  if (uRuas > 0.0) luz *= mix(1.0, 0.3 + 2.4 * ruas(vUv * vec2(60000.0, 33000.0)), uRuas);
  vec3 cidade = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.8, 0.52), smoothstep(0.04, 0.8, luz)) * (1.0 - exp(-mix(2.3, 1.25, uRuas) * luz)) * 1.05;
  float claridade = dot(solo, vec3(0.3, 0.6, 0.1));
  vec3 luar = mix(solo, vec3(claridade), 0.65) / (1.0 + 4.0 * claridade) * vec3(0.06, 0.078, 0.115) * (1.0 - 0.72 * mar);
  vec3 noite = (cidade + luar) * smoothstep(0.12, -0.18, l);

  float borda = pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 3.6);
  vec3 ar = corDoAr(l) * borda * (0.04 + 0.72 * smoothstep(-0.18, 0.5, l));
  gl_FragColor = vec4((dia + noite + ar) * uPeso * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

/** Nuvens: a textura dá a massa e um ruído em camadas dá o recorte fino; na borda do disco elas somem no ar. */
const FRAGMENTO_DAS_NUVENS = `
uniform sampler2D tNuvens;
uniform vec3 uSol;
uniform vec3 uSolNaCasca;
uniform float uPeso;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vNo;
varying vec3 vW;
varying vec4 vClip;
${BICUBICA}
${MASCARA}
${COR_DO_SOL}
float sorteio3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float ruido(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(sorteio3(i), sorteio3(i + vec3(1, 0, 0)), f.x), mix(sorteio3(i + vec3(0, 1, 0)), sorteio3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(sorteio3(i + vec3(0, 0, 1)), sorteio3(i + vec3(1, 0, 1)), f.x), mix(sorteio3(i + vec3(0, 1, 1)), sorteio3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float camadas(vec3 p) {
  float soma = 0.0;
  float peso = 0.5;
  for (int i = 0; i < OITAVAS; i++) {
    soma += peso * ruido(p);
    p = p * 2.13 + 17.0;
    peso *= 0.5;
  }
  return soma / (1.0 - 2.0 * peso);
}
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vW);
  float l = dot(n, uSol);
  float massa = max(bic(tNuvens, vUv).r, 0.0);
  float recorte = camadas(normalize(vNo) * 46.0) - 0.5;
  float a = clamp(massa + recorte * 1.1 * smoothstep(0.02, 0.4, massa) * (1.0 - 0.6 * massa), 0.0, 1.0);
  float adiante = texture2D(tNuvens, vUv + vec2(uSolNaCasca.x * vNo.z - uSolNaCasca.z * vNo.x, uSolNaCasca.y) * vec2(0.0035, 0.005)).r;
  float relevo = clamp(1.0 + 0.9 * (massa - adiante) + recorte * 0.5, 0.45, 1.5);
  vec3 luz = corDoSol(l) * smoothstep(-0.12, 0.4, l) * 0.86 * relevo + vec3(0.006, 0.009, 0.016);
  float naBorda = smoothstep(0.02, 0.3, dot(n, v));
  float veu = 1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip);
  gl_FragColor = vec4(luz * veu, a * 0.92 * naBorda * uPeso * (0.14 + 0.86 * smoothstep(-0.25, 0.15, l)));
  #include <colorspace_fragment>
}`;

const VERTICE_DO_HALO = `
varying vec3 vNv;
varying vec3 vN;
varying vec4 vClip;
void main() {
  vNv = normalize(normalMatrix * normal);
  vN = normalize(mat3(modelMatrix) * normal);
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
}`;

/** Halo da atmosfera: forte do lado do sol, alaranjado no terminador e só um fio azulado na noite. */
const FRAGMENTO_DO_HALO = `
uniform float uPeso;
uniform vec3 uSol;
varying vec3 vNv;
varying vec3 vN;
varying vec4 vClip;
${MASCARA}
${COR_DO_SOL}
void main() {
  float l = dot(normalize(vN), uSol);
  float i = pow(max(0.62 - dot(vNv, vec3(0.0, 0.0, 1.0)), 0.0), 5.0);
  float dia = 0.1 + 0.9 * smoothstep(-0.3, 0.45, l);
  gl_FragColor = vec4(corDoAr(l) * i * dia * uPeso * 0.42 * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

const VERTICE_DA_DOBRA = `
attribute vec3 aCor;
varying vec3 vCor;
varying vec4 vClip;
void main() {
  vCor = aCor;
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
}`;

const FRAGMENTO_DA_DOBRA = `
uniform float uOpacidade;
uniform vec3 uDisco;
varying vec3 vCor;
varying vec4 vClip;
${MASCARA}
void main() {
  vec2 p = vClip.xy / vClip.w;
  float fora = smoothstep(uDisco.z - 0.012, uDisco.z + 0.012, length(vec2((p.x - uDisco.x) * uAspecto, p.y - uDisco.y)));
  gl_FragColor = vec4(vCor * uOpacidade * fora * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

/** Dobra do protótipo: riscos ao longo de -z (raio 3 a 41, z de 8 a -222), cabeça clara e cauda apagada. */
function geometriaDaDobra(total: number): THREE.BufferGeometry {
  const rnd = criarAleatorio(SEMENTE + 21);
  const posicoes = new Float32Array(total * 6);
  const cores = new Float32Array(total * 6);
  for (let k = 0; k < total; k++) {
    const a = rnd() * 6.2832;
    const r = 3 + Math.pow(rnd(), 0.7) * 38;
    const z = -rnd() * 230 + 8;
    const comprimento = 3 + rnd() * 10;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    posicoes.set([x, y, z, x, y, z - comprimento], k * 6);
    const c = 0.45 + rnd() * 0.55;
    cores.set([c * 0.8, c * 0.9, c, 0, 0, 0], k * 6);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
  geometria.setAttribute('aCor', new THREE.BufferAttribute(cores, 3));
  return geometria;
}

/** Ponto do Rio na esfera unitária do `SphereGeometry` (u = longitude, v = colatitude), como `rioL` do protótipo. */
function rioNaEsfera(): THREE.Vector3 {
  const fi = ((RIO[1] + 180) / 360) * Math.PI * 2;
  const te = ((90 - RIO[0]) * Math.PI) / 180;
  return new THREE.Vector3(-Math.cos(fi) * Math.sin(te), Math.cos(te), Math.sin(fi) * Math.sin(te));
}

function textura(imagem: HTMLImageElement, cor: THREE.ColorSpace, anisotropia: number): THREE.Texture {
  const t = new THREE.Texture(imagem);
  t.colorSpace = cor;
  t.anisotropy = anisotropia;
  t.needsUpdate = true;
  return t;
}

const proximoQuadro = () => new Promise<void>((resolver) => requestAnimationFrame(() => resolver()));

/**
 * Mergulho: da constelação até o Rio de Janeiro à noite, como o protótipo. A descida (0 a 1) é a fração bruta da
 * seção (`dentro`, como o `fr` do protótipo), suavizada: a câmera sai da constelação, atravessa a dobra (riscos
 * esticados, de 0,1 a 0,5) e desce pelas curvas `curvaPos`/`curvaOlho` até o Rio, numa Terra de raio 40 em
 * (0, 0, -260) com dia, noite (luzes das cidades), nuvens e halo fraco. O bloom cai de 0,36 a 0,56 da descida (a
 * Terra sem o halo estourado). A Terra acende com o peso até 0,35; na saída para a sala o núcleo troca o peso de
 * visão do mergulho para a sala de uma vez, sob o clarão (`pesosDeVisao`), então a câmera fica no Rio até o corte. As texturas vêm
 * do próprio site: `preparar` as baixa a um capítulo de distância e a montagem sobe uma por quadro para a GPU. Não
 * é sólida: a constelação segue acesa enquanto a câmera a atravessa. Sem paralaxe, como no protótipo. Com o portão
 * da sala esperando (`esperaDaSala`) e a rolagem na última parada, a câmera segue descendo por tempo rumo ao Rio
 * (`parametroNaEspera`, sem chegar ao clarão) e a altitude da leitura continua caindo; liberada a rolagem, a câmera
 * não volta: fica no ponto da espera até a rolagem alcançá-lo, e só recua, suave, se o visitante voltar.
 */
export const capitulo: Capitulo = {
  id: 'mergulho',
  async montar(palco: Palco): Promise<CenaDoCapitulo> {
    const fotos = await preparar();
    const grupo = new THREE.Group();
    grupo.visible = false;
    const anisotropia = Math.min(8, palco.renderer.capabilities.getMaxAnisotropy());
    const texturas = {
      dia: textura(fotos.dia, THREE.SRGBColorSpace, anisotropia),
      noite: textura(fotos.noite, THREE.SRGBColorSpace, anisotropia),
      nuvens: textura(fotos.nuvens, THREE.SRGBColorSpace, anisotropia),
      sudeste: textura(fotos.sudeste, THREE.SRGBColorSpace, anisotropia),
      rio: textura(fotos.rio, THREE.SRGBColorSpace, anisotropia),
    };
    texturas.nuvens.wrapS = THREE.RepeatWrapping;
    const todasAsTexturas = Object.values(texturas);
    const u = {
      peso: { value: 0 },
      opacidade: { value: 0 },
      sol: { value: SOL },
      solLocal: { value: new THREE.Vector3() },
      solNaCasca: { value: new THREE.Vector3() },
      giroDasNuvens: { value: 0 },
      ruas: { value: 0 },
      disco: { value: new THREE.Vector3(0, 0, 0) },
    };
    const materialDoGlobo = new THREE.ShaderMaterial({
      uniforms: {
        tDia: { value: texturas.dia },
        tNoite: { value: texturas.noite },
        tNuvens: { value: texturas.nuvens },
        tSudeste: { value: texturas.sudeste },
        tRio: { value: texturas.rio },
        uCaixaDoSudeste: { value: RECORTE_DO_SUDESTE },
        uCaixaDoRio: { value: RECORTE_DO_RIO },
        uSol: u.sol,
        uSolLocal: u.solLocal,
        uGiroDasNuvens: u.giroDasNuvens,
        uRuas: u.ruas,
        uPeso: u.peso,
        ...palco.veu,
      },
      vertexShader: VERTICE_DA_TERRA,
      fragmentShader: FRAGMENTO_DO_GLOBO,
    });
    const materialDasNuvens = new THREE.ShaderMaterial({
      uniforms: { tNuvens: { value: texturas.nuvens }, uSol: u.sol, uSolNaCasca: u.solNaCasca, uPeso: u.peso, ...palco.veu },
      defines: { OITAVAS: palco.celular ? 3 : 5 },
      vertexShader: VERTICE_DA_TERRA,
      fragmentShader: FRAGMENTO_DAS_NUVENS,
      transparent: true,
      depthWrite: false,
    });
    const materialDoHalo = new THREE.ShaderMaterial({
      uniforms: { uPeso: u.peso, uSol: u.sol, ...palco.veu },
      vertexShader: VERTICE_DO_HALO,
      fragmentShader: FRAGMENTO_DO_HALO,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const materialDaDobra = new THREE.ShaderMaterial({
      uniforms: { uOpacidade: u.opacidade, uDisco: u.disco, ...palco.veu },
      vertexShader: VERTICE_DA_DOBRA,
      fragmentShader: FRAGMENTO_DA_DOBRA,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const geometrias = [
      new THREE.SphereGeometry(RAIO, 128, 128),
      new THREE.SphereGeometry(RAIO * 1.012, 96, 96),
      new THREE.SphereGeometry(RAIO * 1.06, 64, 64),
      geometriaDaDobra(palco.celular ? 420 : 820),
    ] as const;
    const [esfera, casca, aura, riscos] = geometrias;
    const terra = new THREE.Group();
    terra.position.copy(CENTRO);
    const nuvens = new THREE.Mesh(casca, materialDasNuvens);
    terra.add(new THREE.Mesh(esfera, materialDoGlobo), nuvens, new THREE.Mesh(aura, materialDoHalo));
    const rioLocal = rioNaEsfera();
    terra.quaternion.setFromUnitVectors(rioLocal, new THREE.Vector3(0.25, 0.18, 1).normalize());
    u.solLocal.value.copy(SOL).applyQuaternion(terra.quaternion.clone().invert());
    const rioNoMundo = rioLocal.clone().applyQuaternion(terra.quaternion);
    const rio = CENTRO.clone().addScaledVector(rioNoMundo, RAIO);
    const acimaDoRio = (altitude: number) => CENTRO.clone().addScaledVector(rioNoMundo, RAIO + altitude);
    const curvaDaPosicao = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.6, 13.2),
      new THREE.Vector3(0, 0.6, 5),
      new THREE.Vector3(0, 0, -8),
      new THREE.Vector3(0.6, -0.2, -60),
      new THREE.Vector3(2, 0.5, -140),
      acimaDoRio(55),
      acimaDoRio(14),
      acimaDoRio(3.2),
      acimaDoRio(0.9),
    ]);
    const curvaDoOlhar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -20),
      new THREE.Vector3(0, 0, -60),
      CENTRO.clone(),
      CENTRO.clone(),
      CENTRO.clone().lerp(rio, 0.7),
      rio.clone(),
      rio.clone(),
      rio.clone(),
    ]);
    const dobra = new THREE.LineSegments(riscos, materialDaDobra);
    dobra.frustumCulled = false;
    grupo.add(terra, dobra);

    const liberar = () => {
      for (const geometria of geometrias) geometria.dispose();
      for (const material of [materialDoGlobo, materialDasNuvens, materialDoHalo, materialDaDobra]) material.dispose();
      for (const t of todasAsTexturas) t.dispose();
    };

    palco.cena.add(grupo);
    try {
      await precompilar(palco, grupo);
      for (const t of todasAsTexturas) {
        palco.renderer.initTexture(t);
        await proximoQuadro();
      }
    } catch (erro) {
      palco.cena.remove(grupo);
      liberar();
      throw erro;
    }

    const visao: VisaoDaCamera = { posicao: new THREE.Vector3(0, 1.6, 13.2), alvo: new THREE.Vector3() };
    const leitura = document.querySelector('#mergulho .leitura');
    const leituraKm = leitura?.querySelector('[data-km]') ?? null;
    const formatoDoKm = new Intl.NumberFormat(document.documentElement.lang || 'pt-BR');
    const naAltitude = new THREE.Vector3();
    const noClip = new THREE.Vector3();
    const rioVetor: Vetor = [rio.x, rio.y, rio.z];
    const tela = { x: 0, y: 0, ok: false };
    const traco = document.createElement('span');
    Object.assign(traco.style, { position: 'absolute', background: 'var(--ink-2)' });
    const caixaDaLeitura = { largura: 0, altura: 0 };
    let ladoDoTraco = '';
    if (leitura instanceof HTMLElement) {
      Object.assign(leitura.style, { left: '0', top: '0', bottom: 'auto', textShadow: '0 0 2px #000, 0 0 6px #000, 0 0 14px #000' });
      leitura.appendChild(traco);
    }
    let kmEscrito = -1;
    let opacidadeDaLeitura = 0;
    let fracaoDoQuadro = 0;
    let pesoAtual = 0;
    let descida = 0;
    let parametro = 0;
    let esperaDesde = -1;
    let inicioDaEspera = 0;
    let piso = -1;
    let recuo = 0;

    return {
      solida: false,
      camera(fracao) {
        const naCurva = fracao === fracaoDoQuadro ? parametro : parametroDaDescida(fracao);
        curvaDaPosicao.getPoint(naCurva, visao.posicao);
        curvaDoOlhar.getPoint(naCurva, visao.alvo);
        return visao;
      },
      forcaDoBloom(peso) {
        return (1 - 0.82 * suavizarDegrau(0.36, 0.56, descida)) * (1 - 0.42 * suavizarDegrau(0.3, 1, peso));
      },
      atualizar(peso, tempo, dt, quadro) {
        const k = quadro.ids.indexOf('mergulho');
        fracaoDoQuadro = k === quadro.indice ? quadro.fracao : k < quadro.indice ? 1 : 0;
        const alvo = k === quadro.indice ? quadro.dentro : fracaoDoQuadro;
        const continuo = peso > 0 && pesoAtual > 0;
        descida = continuo ? suavizar(descida, alvo, dt) : alvo;
        pesoAtual = peso;
        const daDescida = parametroDaDescida(descida);
        const naUltimaParada = k === quadro.indice && alvo >= DESCIDA_DA_ESPERA;
        if (quadro.esperaDaSala === true && naUltimaParada && continuo) {
          if (esperaDesde < 0) {
            esperaDesde = tempo;
            inicioDaEspera = Math.max(parametro, daDescida);
          }
          piso = parametroNaEspera(inicioDaEspera, tempo - esperaDesde);
        } else {
          esperaDesde = -1;
          if (piso >= 0 && (!continuo || !(naUltimaParada || k < quadro.indice))) {
            recuo = continuo ? Math.max(0, piso - daDescida) : 0;
            piso = -1;
          } else if (daDescida >= piso) piso = -1;
        }
        recuo = continuo && recuo > 1e-4 ? recuo * Math.exp(-dt * SUAVIDADE) : 0;
        parametro = Math.min(1, Math.max(daDescida, piso) + recuo);
        grupo.visible = peso > 0.001;
        if (!grupo.visible) {
          if (opacidadeDaLeitura !== 0 && leitura instanceof HTMLElement) {
            opacidadeDaLeitura = 0;
            leitura.style.opacity = '0';
          }
          return;
        }
        u.peso.value = suavizarDegrau(0, 0.35, peso);
        u.opacidade.value = suavizarDegrau(0.1, 0.2, descida) * (1 - suavizarDegrau(0.36, 0.5, descida)) * 0.85 * peso;
        dobra.visible = u.opacidade.value > 0.001;
        nuvens.rotation.y = tempo * 0.004;
        u.giroDasNuvens.value = nuvens.rotation.y / (Math.PI * 2);
        u.solNaCasca.value.copy(u.solLocal.value).applyAxisAngle(EIXO_DA_TERRA, -nuvens.rotation.y);
        curvaDaPosicao.getPoint(parametro, naAltitude);
        const altitude = naAltitude.distanceTo(rio);
        u.ruas.value = 1 - suavizarDegrau(RUAS_CHEIAS, RUAS_DESDE, altitude);
        if (leitura instanceof HTMLElement && leituraKm) {
          const opacidade = suavizarDegrau(0.42, 0.5, descida) * (1 - suavizarDegrau(0.84, 0.9, descida)) * suavizarDegrau(0.6, 1, peso);
          if (Math.abs(opacidade - opacidadeDaLeitura) > 0.01 || (opacidade === 0) !== (opacidadeDaLeitura === 0)) {
            opacidadeDaLeitura = opacidade;
            leitura.style.opacity = opacidade.toFixed(2);
          }
          if (opacidade > 0) {
            const km = Math.round((altitude * RAIO_DA_TERRA_KM) / RAIO);
            if (km !== kmEscrito) {
              kmEscrito = km;
              leituraKm.textContent = formatoDoKm.format(km);
            }
          }
        }
      },
      aposCamera(palcoAtual) {
        const camera = palcoAtual.camera;
        if (dobra.visible) {
          noClip.copy(CENTRO).project(camera);
          const raioNdc = raioNaTelaDaEsfera(camera.position.distanceTo(CENTRO), RAIO * 1.012, camera.projectionMatrix.elements[5] ?? 1);
          u.disco.value.set(noClip.x, noClip.y, Math.min(raioNdc, 1e4));
        }
        if (!(leitura instanceof HTMLElement) || opacidadeDaLeitura <= 0) return;
        if (caixaDaLeitura.largura === 0) {
          caixaDaLeitura.largura = leitura.offsetWidth;
          caixaDaLeitura.altura = leitura.offsetHeight;
        }
        projetar(rioVetor, camera, tela, undefined);
        const janela = { largura: window.innerWidth, altura: window.innerHeight };
        const pouso = tela.ok ? posicaoDaLeitura(tela, caixaDaLeitura, janela) : null;
        if (!pouso) {
          leitura.style.visibility = 'hidden';
          return;
        }
        leitura.style.visibility = '';
        leitura.style.transform = `translate(${pouso.x.toFixed(1)}px, ${pouso.y.toFixed(1)}px)`;
        if (pouso.lado === ladoDoTraco) return;
        ladoDoTraco = pouso.lado;
        leitura.style.textAlign = pouso.lado === 'direita' ? 'left' : pouso.lado === 'esquerda' ? 'right' : 'center';
        Object.assign(
          traco.style,
          pouso.lado === 'abaixo'
            ? { left: '50%', right: 'auto', top: `${-RECUO_DA_LEITURA * 0.7}px`, width: '1px', height: `${RECUO_DA_LEITURA * 0.7}px` }
            : {
                left: pouso.lado === 'direita' ? `${-RECUO_DA_LEITURA}px` : 'auto',
                right: pouso.lado === 'esquerda' ? `${-RECUO_DA_LEITURA}px` : 'auto',
                top: `${ALTURA_DO_TRACO}px`,
                width: `${RECUO_DA_LEITURA}px`,
                height: '1px',
              },
        );
      },
      descartar() {
        if (leitura instanceof HTMLElement) {
          leitura.style.cssText = '';
          traco.remove();
        }
        palco.cena.remove(grupo);
        liberar();
        imagens = null;
      },
    };
  },
};
