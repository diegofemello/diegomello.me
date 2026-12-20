import { MAXIMO_DE_CAIXAS } from '../nucleo/veu';

const MAXIMO_DE_MASCARAS = MAXIMO_DE_CAIXAS;

/** GLSL do véu de leitura: uniforms de `Palco.veu` e `sobTexto(clip)`, 0 a 1, para quem desenha sob o texto. */
export const MASCARA = `
uniform vec4 uMascaras[${MAXIMO_DE_MASCARAS}];
uniform float uTotalDeMascaras;
uniform float uAspecto;
float sobTexto(vec4 clip) {
  vec2 ndc = clip.xy / clip.w;
  float cobre = 0.0;
  for (int i = 0; i < ${MAXIMO_DE_MASCARAS}; i++) {
    if (float(i) >= uTotalDeMascaras) break;
    vec4 r = uMascaras[i];
    vec2 d = max(r.xy - ndc, ndc - r.zw);
    cobre = max(cobre, 1.0 - smoothstep(0.0, 0.09, max(d.x * uAspecto, d.y)));
  }
  return cobre;
}`;

const APAGAR_SOB_TEXTO = 'vAlfa *= 1.0 - 0.72 * sobTexto(gl_Position);';

export const FRAGMENTO_DO_PONTO = `
varying vec3 vCor;
varying float vAlfa;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d2 = dot(c, c);
  float a = exp(-d2 * 22.0) + 0.55 * exp(-d2 * 170.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCor * a * vAlfa, 1.0);
  #include <colorspace_fragment>
}`;

const CHEGADA = `
float chegada(float fase) {
  float k = clamp(uIntro * 1.7 - fract(fase * 3.7) * 0.7, 0.0, 1.0);
  return 1.0 - pow(1.0 - k, 3.0);
}
float cintilar(float fase) {
  return 0.72 + 0.28 * sin(uTempo * (0.8 + fract(fase * 5.3) * 2.2) + fase * 20.0);
}`;

export const VERTICE_DA_NEBULOSA = `
attribute vec3 aInicio;
attribute vec3 aCor;
attribute vec2 aDados;
attribute vec4 aHarness;
attribute vec4 aFirjan;
attribute vec4 aTrajetoria;
attribute vec3 aExtra0;
attribute vec3 aExtra1;
attribute vec3 aExtra2;
attribute vec3 aCorExtra0;
attribute vec3 aCorExtra1;
attribute vec3 aCorExtra2;
uniform float uTempo;
uniform float uIntro;
uniform float uPix;
uniform float uTurbulencia;
uniform float uVertical;
uniform float uFluxo;
uniform float uBrilho;
uniform float uSolidez;
uniform vec4 uPesos;
uniform vec3 uPesosExtras;
uniform vec3 uGrade;
varying vec3 vCor;
varying float vAlfa;
${CHEGADA}
${MASCARA}
vec2 centroDaCelula(float t, vec3 grade) {
  float linha = floor((t + 0.5) / grade.x);
  float coluna = t - linha * grade.x;
  float vazias = linha > grade.y - 1.5 ? (grade.x * grade.y - 137.0) * 0.5 : 0.0;
  return vec2((coluna + vazias - (grade.x - 1.0) * 0.5) * grade.z, ((grade.y - 1.0) * 0.5 - linha) * grade.z);
}
void main() {
  float tamanho = aDados.x;
  float fase = aDados.y;
  float k = chegada(fase);
  vec3 h;
  if (aHarness.w > 1.5) {
    h = uVertical > 0.5 ? vec3(aHarness.y * 0.923, aHarness.x, aHarness.z) : aHarness.xyz;
  } else {
    float x = mix(-uFluxo, uFluxo, fract((aHarness.x + 9.0) / 18.0 + uTempo * 0.05));
    if (aHarness.w > 0.5 && x > -0.12) x = -0.12 - fract(fase * 9.1) * 0.9;
    h = uVertical > 0.5 ? vec3(aHarness.y * 0.714, -x, aHarness.z) : vec3(x, aHarness.y, aHarness.z);
  }
  vec2 dentro = (aFirjan.xy - centroDaCelula(aFirjan.w, vec3(17.0, 9.0, 0.56))) * (uGrade.z / 0.56);
  vec3 f = vec3(centroDaCelula(aFirjan.w, uGrade) + dentro, aFirjan.z);
  vec3 base = position * uPesos.x + h * uPesos.y + f * uPesos.z + aTrajetoria.xyz * uPesos.w
    + aExtra0 * uPesosExtras.x + aExtra1 * uPesosExtras.y + aExtra2 * uPesosExtras.z;
  base += vec3(sin(fase * 13.0 + uTempo * 0.6), cos(fase * 7.0 + uTempo * 0.5), sin(fase * 5.0 + uTempo * 0.4)) * uTurbulencia * 1.4;
  vec3 p = mix(aInicio, base, k);
  p += vec3(sin(uTempo * 0.31 + fase * 11.0), cos(uTempo * 0.27 + fase * 7.0), sin(uTempo * 0.23 + fase * 5.0)) * 0.025;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dz = max(-mv.z, 0.1);
  float cheio = uPesos.x + uPesos.w + uPesosExtras.x + uPesosExtras.y + uPesosExtras.z;
  float tam = (tamanho * cheio + tamanho * 0.8 * uPesos.y + min(tamanho, 1.4) * uPesos.z) * (1.0 - 0.6 * uSolidez);
  gl_PointSize = min(tam * uPix * (30.0 / dz), 36.0 * uPix);
  vec3 cH = aHarness.w > 1.5 ? vec3(0.55, 0.58, 0.75) * 2.4
    : (aHarness.w > 0.5 ? vec3(1.0, 0.42, 0.3)
    : mix(vec3(0.55, 0.5, 1.0), vec3(0.4, 1.0, 0.85), step(0.0, uVertical > 0.5 ? -h.y : h.x)));
  vec3 cF = aFirjan.w < 40.0 ? vec3(0.45, 0.62, 1.0) : (aFirjan.w < 95.0 ? vec3(0.71, 0.55, 1.0) : vec3(1.0, 0.82, 0.45));
  vec3 cT = mix(vec3(0.55, 0.6, 0.75), vec3(1.0, 0.82, 0.45), aTrajetoria.w);
  vCor = aCor * uPesos.x + aCorExtra0 * uPesosExtras.x + aCorExtra1 * uPesosExtras.y + aCorExtra2 * uPesosExtras.z
    + (cH * uPesos.y + cF * uPesos.z + cT * uPesos.w) * (0.35 + 0.4 * fract(fase * 4.7));
  vAlfa = cintilar(fase) * (0.2 + 0.8 * k) * smoothstep(2.5, 7.0, dz) * (1.0 + uTurbulencia * 0.6) * uBrilho * (1.0 - uSolidez);
  ${APAGAR_SOB_TEXTO}
}`;

export const VERTICE_DO_PONTO = `
attribute vec3 aInicio;
attribute vec3 aCor;
attribute vec2 aDados;
uniform float uTempo;
uniform float uIntro;
uniform float uPix;
uniform float uVisivel;
uniform float uBrilho;
varying vec3 vCor;
varying float vAlfa;
${CHEGADA}
${MASCARA}
void main() {
  float k = chegada(aDados.y);
  vec4 mv = modelViewMatrix * vec4(mix(aInicio, position, k), 1.0);
  gl_Position = projectionMatrix * mv;
  float dz = max(-mv.z, 0.1);
  gl_PointSize = min(aDados.x * uPix * (30.0 / dz), 36.0 * uPix);
  vCor = aCor;
  vAlfa = cintilar(aDados.y) * (0.2 + 0.8 * k) * smoothstep(2.5, 7.0, dz) * uVisivel * uBrilho;
  ${APAGAR_SOB_TEXTO}
}`;

export const VERTICE_DO_PULSO = `
attribute vec3 aDestino;
attribute vec3 aCor;
attribute vec3 aMovimento;
uniform float uTempo;
uniform float uIntro;
uniform float uPix;
uniform float uVisivel;
varying vec3 vCor;
varying float vAlfa;
${MASCARA}
void main() {
  float t = fract(uTempo * aMovimento.x + aMovimento.y);
  vec4 mv = modelViewMatrix * vec4(mix(position, aDestino, t), 1.0);
  gl_Position = projectionMatrix * mv;
  float envelope = sin(3.14159 * t);
  gl_PointSize = min(aMovimento.z * uPix * (30.0 / max(-mv.z, 0.1)), 28.0 * uPix) * (0.35 + 0.65 * envelope);
  vCor = aCor;
  vAlfa = envelope * smoothstep(0.75, 1.0, uIntro) * uVisivel;
  ${APAGAR_SOB_TEXTO}
}`;
