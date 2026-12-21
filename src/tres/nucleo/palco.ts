import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { consultaDoCelular } from './celular';
import type { Nivel, Palco, VeuDeLeitura } from './tipos';
import { criarVeu, MAXIMO_DE_CAIXAS } from './veu';

export interface PalcoVivo extends Palco {
  composer: EffectComposer | null;
  bloom: UnrealBloomPass | null;
  /** Reaplica tamanho, proporção e DPR. No celular, ignora só a variação de altura menor que 20% (barra de endereço). */
  redimensionar(forcar?: boolean): void;
  /** Troca o nível; sair de `alto` libera o bloom, os passes e o composer. */
  aplicarNivel(nivel: Nivel): void;
  enquadrar(deslocX: number, deslocY: number, zoom: number): void;
  desenhar(): void;
  /** Libera tudo, perde o contexto WebGL de propósito e remove o canvas. */
  encerrar(): void;
}

const FOV_CELULAR = 64;
const FOV_DESKTOP = 46;
const VARIACAO_DE_ALTURA_IGNORADA = 0.2;
/**
 * Amostras por pixel do alvo em que a cena é desenhada: o `antialias` do contexto só vale para o que vai direto à tela,
 * e sem isto as arestas dos sólidos (blocos, barras, borda da Terra) saem em degraus. Só abaixo de DPR 1,5: acima disso o
 * degrau quase não se vê e o custo explode (a 3840×2160 o quadro foi de 2 ms a 15 ms numa RTX 3060 Ti).
 */
const AMOSTRAS_POR_PIXEL = 4;
const RAZAO_SEM_DEGRAU = 1.5;
const amostrasPara = (razao: number) => (razao < RAZAO_SEM_DEGRAU ? AMOSTRAS_POR_PIXEL : 0);

/**
 * Fundo #020308 na tela. No caminho do composer o renderer codifica a cor de limpeza para sRGB e o OutputPass
 * codifica de novo; por isso o fundo entra já decodificado uma vez (valores sRGB de #020308 em linear).
 */
const FUNDO_NA_TELA = new THREE.Color(0x020308);
const FUNDO_PARA_COMPOSER = new THREE.Color().setRGB(0.000607, 0.000911, 0.002473, THREE.SRGBColorSpace);

const razaoDePixel = (nivel: Nivel, celular: boolean) =>
  nivel === 'alto' ? Math.min(window.devicePixelRatio || 1, celular ? 1.5 : 2) : 1;

/** Margem (px) do véu além da caixa do texto: cobre o halo do bloom que vaza para dentro dela. */
const MARGEM_DO_VEU_PX = 28;

/**
 * Passo depois do bloom: escurece o quadro (partículas e halo) nas caixas do véu, com borda suave. Usa os
 * próprios uniforms do véu (o `ShaderPass` com material não os clona).
 */
function passoDoVeu(veu: VeuDeLeitura, margem: THREE.Vector2): ShaderPass {
  const material = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uMargem: { value: margem }, ...veu },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
uniform sampler2D tDiffuse;
uniform vec4 uMascaras[${MAXIMO_DE_CAIXAS}];
uniform float uTotalDeMascaras;
uniform float uAspecto;
uniform vec2 uMargem;
varying vec2 vUv;
void main() {
  vec4 cor = texture2D(tDiffuse, vUv);
  vec2 ndc = vUv * 2.0 - 1.0;
  float cobre = 0.0;
  for (int i = 0; i < ${MAXIMO_DE_CAIXAS}; i++) {
    if (float(i) >= uTotalDeMascaras) break;
    vec4 r = uMascaras[i];
    vec2 d = max(r.xy - uMargem - ndc, ndc - r.zw - uMargem);
    vec2 q = vec2(d.x * uAspecto, d.y);
    float fora = length(max(q, 0.0)) / 0.17;
    cobre = max(cobre, exp(-fora * fora));
  }
  gl_FragColor = vec4(cor.rgb * (1.0 - 0.86 * cobre), cor.a);
}`,
  });
  return new ShaderPass(material);
}

/**
 * Monta renderer, cena, câmera e pós-processamento (bloom). Lança se o WebGL não existir. `suavizar` liga o
 * antisserrilhado do que se desenha direto na tela (a sala e os estudos de caso); não dá para trocá-lo depois, então
 * quem nasce em `alto` e é rebaixado a `medio` segue com ele.
 */
export function criarPalco(nivel: Nivel, hospedeiro: HTMLElement, suavizar?: boolean): PalcoVivo {
  const celular = consultaDoCelular().matches;
  const antialias = suavizar ?? (nivel === 'alto' && amostrasPara(razaoDePixel(nivel, celular)) > 0);
  const renderer = new THREE.WebGLRenderer({ antialias, alpha: false, powerPreference: 'high-performance' });
  const aplicarFundo = (comComposer: boolean) => {
    renderer.setClearColor(comComposer ? FUNDO_PARA_COMPOSER : FUNDO_NA_TELA, 1);
  };
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'palco-3d';
  hospedeiro.appendChild(renderer.domElement);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(celular ? FOV_CELULAR : FOV_DESKTOP, 1, 0.1, 400);
  camera.position.set(0, 0, 10);

  let ultimaLargura = 0;
  let ultimaAltura = 0;
  const veu = criarVeu();
  const margemDoVeu = new THREE.Vector2();
  let passoDoVeuAtual: ShaderPass | null = null;

  const montarPosProcesso = () => {
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(cena, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), celular ? 0.95 : 1.15, 0.4, 0.06);
    composer.addPass(bloom);
    passoDoVeuAtual = passoDoVeu(veu, margemDoVeu);
    composer.addPass(passoDoVeuAtual);
    composer.addPass(new OutputPass());
    palco.composer = composer;
    palco.bloom = bloom;
    aplicarFundo(true);
  };

  const liberarPosProcesso = () => {
    palco.bloom?.dispose();
    passoDoVeuAtual?.dispose();
    passoDoVeuAtual = null;
    palco.composer?.dispose();
    palco.bloom = null;
    palco.composer = null;
    aplicarFundo(false);
  };

  const palco: PalcoVivo = {
    renderer,
    cena,
    camera,
    nivel,
    celular,
    veu,
    composer: null,
    bloom: null,
    redimensionar(forcar = false) {
      const largura = window.innerWidth;
      const altura = window.innerHeight;
      const celularAgora = consultaDoCelular().matches;
      const mudouDeClasse = celularAgora !== palco.celular;
      if (mudouDeClasse) {
        palco.celular = celularAgora;
        camera.fov = celularAgora ? FOV_CELULAR : FOV_DESKTOP;
      }
      const soBarraDeEndereco =
        palco.celular &&
        largura === ultimaLargura &&
        ultimaAltura > 0 &&
        Math.abs(altura - ultimaAltura) / ultimaAltura < VARIACAO_DE_ALTURA_IGNORADA;
      if (!forcar && !mudouDeClasse && soBarraDeEndereco) return;
      ultimaLargura = largura;
      ultimaAltura = altura;
      const razao = razaoDePixel(palco.nivel, palco.celular);
      renderer.setPixelRatio(razao);
      renderer.setSize(largura, altura, false);
      if (palco.composer) {
        const alvoDaCena = palco.composer.renderTarget2;
        if (alvoDaCena.samples !== amostrasPara(razao)) {
          alvoDaCena.samples = amostrasPara(razao);
          alvoDaCena.dispose();
        }
        palco.composer.setPixelRatio(razao);
        palco.composer.setSize(largura, altura);
      }
      palco.bloom?.resolution.set(largura, altura);
      margemDoVeu.set((MARGEM_DO_VEU_PX / largura) * 2, (MARGEM_DO_VEU_PX / altura) * 2);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
    },
    aplicarNivel(proximo) {
      palco.nivel = proximo;
      if (proximo !== 'alto') liberarPosProcesso();
      else if (!palco.composer) montarPosProcesso();
      palco.redimensionar(true);
    },
    enquadrar(deslocX, deslocY, zoom) {
      const largura = window.innerWidth;
      const altura = window.innerHeight;
      camera.zoom = zoom;
      camera.setViewOffset(largura, altura, -deslocX * largura, deslocY * altura, largura, altura);
      camera.updateProjectionMatrix();
    },
    /** A cena vai sempre para o `renderTarget2` (o único com amostras): a troca de alvos do composer sobrevive ao quadro. */
    desenhar() {
      if (passoDoVeuAtual) passoDoVeuAtual.enabled = veu.uTotalDeMascaras.value > 0;
      if (palco.composer) {
        palco.composer.readBuffer = palco.composer.renderTarget2;
        palco.composer.writeBuffer = palco.composer.renderTarget1;
        palco.composer.render();
      } else renderer.render(cena, camera);
    },
    encerrar() {
      liberarPosProcesso();
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  aplicarFundo(false);
  if (nivel === 'alto') montarPosProcesso();
  palco.redimensionar(true);
  return palco;
}
