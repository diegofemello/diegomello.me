import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Nivel, Palco } from './tipos';

export interface PalcoVivo extends Palco {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  redimensionar(): void;
  aplicarNivel(nivel: Nivel): void;
  enquadrar(deslocX: number, deslocY: number, zoom: number): void;
  desenhar(): void;
  encerrar(): void;
}

const FOV_CELULAR = 64;
const FOV_DESKTOP = 46;

const ehCelular = () => window.innerWidth < 820;
const razaoDePixel = (nivel: Nivel, celular: boolean) =>
  nivel === 'alto' ? Math.min(window.devicePixelRatio || 1, celular ? 1.5 : 2) : 1;

/** Monta renderer, cena, câmera e pós-processamento (bloom). Lança se o WebGL não existir. */
export function criarPalco(nivel: Nivel, hospedeiro: HTMLElement): PalcoVivo {
  const celular = ehCelular();
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'palco-3d';
  hospedeiro.appendChild(renderer.domElement);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(celular ? FOV_CELULAR : FOV_DESKTOP, 1, 0.1, 400);
  camera.position.set(0, 0, 10);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), celular ? 0.95 : 1.15, 0.4, 0.06);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const palco: PalcoVivo = {
    renderer,
    cena,
    camera,
    nivel,
    celular,
    composer,
    bloom,
    redimensionar() {
      const largura = window.innerWidth;
      const altura = window.innerHeight;
      renderer.setPixelRatio(razaoDePixel(palco.nivel, palco.celular));
      renderer.setSize(largura, altura, false);
      composer.setPixelRatio(razaoDePixel(palco.nivel, palco.celular));
      composer.setSize(largura, altura);
      bloom.resolution.set(largura, altura);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
    },
    aplicarNivel(proximo) {
      palco.nivel = proximo;
      palco.redimensionar();
    },
    enquadrar(deslocX, deslocY, zoom) {
      const largura = window.innerWidth;
      const altura = window.innerHeight;
      camera.zoom = zoom;
      camera.setViewOffset(largura, altura, -deslocX * largura, deslocY * altura, largura, altura);
      camera.updateProjectionMatrix();
    },
    desenhar() {
      if (palco.nivel === 'alto') composer.render();
      else renderer.render(cena, camera);
    },
    encerrar() {
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  palco.redimensionar();
  return palco;
}
