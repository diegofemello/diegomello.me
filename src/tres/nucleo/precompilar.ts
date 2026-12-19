import * as THREE from 'three';
import type { Palco } from './tipos';

function compilarNoAlvo(palco: Palco, objeto: THREE.Object3D, alvo: THREE.WebGLRenderTarget | null): Promise<unknown> {
  const anterior = palco.renderer.getRenderTarget();
  palco.renderer.setRenderTarget(alvo);
  try {
    return palco.renderer.compileAsync(objeto, palco.camera, palco.cena);
  } finally {
    palco.renderer.setRenderTarget(anterior);
  }
}

/**
 * Compila os shaders de um capítulo na montagem, sem travar (`compileAsync`), na variante em que vão desenhar: no
 * `alto`, a de um alvo fora da tela (o do composer); no `medio`, a da tela. Mesma receita do capítulo bit.
 */
export async function precompilar(palco: Palco, objeto: THREE.Object3D): Promise<void> {
  const alvo = palco.nivel === 'alto' ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
  try {
    await compilarNoAlvo(palco, objeto, alvo);
  } finally {
    alvo?.dispose();
  }
}
