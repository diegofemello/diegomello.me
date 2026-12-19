import type * as THREE from 'three';
import type { CapituloId } from '../../conteudo/ids';

/** Nível de qualidade do 3D: `estatico` = nenhum WebGL, só o HTML. */
export type Nivel = 'alto' | 'medio' | 'estatico';

export interface SinaisDoAparelho {
  webgl: boolean;
  reduzirMovimento: boolean;
  economizarDados: boolean;
  memoriaGb: number | null;
  nucleos: number | null;
  larguraCss: number;
}

export interface Palco {
  renderer: THREE.WebGLRenderer;
  cena: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  nivel: Nivel;
  celular: boolean;
}

/** Cena viva de um capítulo. `peso` (0 a 1) é a presença dela na rolagem; com peso 0 ela deve ficar invisível. */
export interface CenaDoCapitulo {
  readonly solida: boolean;
  camera(fracao: number): { posicao: THREE.Vector3; alvo: THREE.Vector3 };
  atualizar(peso: number, tempo: number, dt: number): void;
  descartar(): void;
}

export interface Capitulo {
  id: CapituloId;
  montar(palco: Palco): Promise<CenaDoCapitulo>;
}
