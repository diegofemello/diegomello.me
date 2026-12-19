import * as THREE from 'three';
import type { VeuDeLeitura } from './tipos';

/** Caixas de texto que o véu aceita por quadro. */
export const MAXIMO_DE_CAIXAS = 12;

export function criarVeu(): VeuDeLeitura {
  return {
    uMascaras: { value: Array.from({ length: MAXIMO_DE_CAIXAS }, () => new THREE.Vector4()) },
    uTotalDeMascaras: { value: 0 },
    uAspecto: { value: 1 },
  };
}
