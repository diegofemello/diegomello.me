import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Nivel, Palco } from './tipos';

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

export const LARGURA_DO_CELULAR = 820;
const FOV_CELULAR = 64;
const FOV_DESKTOP = 46;
const VARIACAO_DE_ALTURA_IGNORADA = 0.2;

/**
 * Fundo #020308 na tela. No caminho do composer o renderer codifica a cor de limpeza para sRGB e o OutputPass
 * codifica de novo; por isso o fundo entra já decodificado uma vez (valores sRGB de #020308 em linear).
 */
const FUNDO_NA_TELA = new THREE.Color(0x020308);
const FUNDO_PARA_COMPOSER = new THREE.Color().setRGB(0.000607, 0.000911, 0.002473, THREE.SRGBColorSpace);

const razaoDePixel =(nivel: Nivel, celular: boolean) =>
  nivel === 'alto' ? Math.min(window.devicePixelRatio || 1, celular ? 1.5 : 2) : 1;

/** Monta renderer, cena, câmera e pós-processamento (bloom). Lança se o WebGL não existir. */
export function criarPalco(nivel: Nivel, hospedeiro: HTMLElement): PalcoVivo {
  const celular = window.innerWidth < LARGURA_DO_CELULAR;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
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

  const montarPosProcesso = () => {
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(cena, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), celular ? 0.95 : 1.15, 0.4, 0.06);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    palco.composer = composer;
    palco.bloom = bloom;
    aplicarFundo(true);
  };

  const liberarPosProcesso = () => {
    palco.bloom?.dispose();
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
    composer: null,
    bloom: null,
    redimensionar(forcar = false) {
      const largura = window.innerWidth;
      const altura = window.innerHeight;
      const celularAgora = largura < LARGURA_DO_CELULAR;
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
      palco.composer?.setPixelRatio(razao);
      palco.composer?.setSize(largura, altura);
      palco.bloom?.resolution.set(largura, altura);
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
    desenhar() {
      if (palco.composer) palco.composer.render();
      else renderer.render(cena, camera);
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
