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

/**
 * Véu de leitura, em uniforms GLSL: caixas (NDC: x0, y0, x1, y1) do texto corrido em tela. As partículas apagam
 * nelas e, no `alto`, o palco escurece o quadro nelas depois do bloom, para o halo não cobrir o texto.
 */
export interface VeuDeLeitura {
  readonly uMascaras: { value: THREE.Vector4[] };
  readonly uTotalDeMascaras: { value: number };
  readonly uAspecto: { value: number };
}

export interface Palco {
  renderer: THREE.WebGLRenderer;
  cena: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  nivel: Nivel;
  celular: boolean;
  veu: VeuDeLeitura;
}

/**
 * Estado global do quadro. `ids` e `pesos` seguem a ordem das seções 3D presentes na página;
 * `posicao` é a etapa contínua (0 a n-1), `indice` a seção lida e `fracao` o progresso 0 a 1 nela.
 */
export interface ContextoDoQuadro {
  readonly posicao: number;
  readonly indice: number;
  readonly fracao: number;
  /** Fração bruta (0 a 1) da seção `indice` sob a referência, sem o patamar de leitura (`Estagio.dentro`). */
  readonly dentro: number;
  readonly ids: readonly CapituloId[];
  readonly pesos: readonly number[];
  /** 0 a 1: quanto a cena sólida montada já tomou o quadro (degrau de 0,82 a 0,99 do peso dela); as partículas apagam. */
  readonly solidez: number;
  /**
   * O portão da sala barrou uma intenção de avançar e a sala ainda não montou: na última parada, o mergulho segue
   * descendo por tempo (`parametroNaEspera`). Ausente fora da home.
   */
  readonly esperaDaSala?: boolean;
}

/**
 * Câmera pedida pelo capítulo. `zoom` (padrão 1) e `deslocamento` [sx, sy] (fração da janela; padrão: o do
 * núcleo, nenhum no celular) enquadram o assunto fora do texto.
 */
export interface VisaoDaCamera {
  posicao: THREE.Vector3;
  alvo: THREE.Vector3;
  zoom?: number;
  deslocamento?: readonly [number, number];
}

/**
 * Cena viva de um capítulo. `peso` (0 a 1) é a presença dela na rolagem; com peso 0 ela deve ficar invisível.
 * `camera(fracao)` recebe 0 a 1 enquanto a seção está cheia, 1 depois dela e 0 antes.
 */
export interface CenaDoCapitulo {
  readonly solida: boolean;
  camera(fracao: number): VisaoDaCamera;
  atualizar(peso: number, tempo: number, dt: number, quadro: ContextoDoQuadro): void;
  /** Multiplicador da força do bloom enquanto o capítulo está presente (padrão 1). */
  forcaDoBloom?(peso: number): number;
  /** Quando o capítulo dominante a declara, ela renderiza a própria cena e câmera no lugar do composer. */
  desenhar?(palco: Palco): void;
  /** Depois de posicionar a câmera, no mesmo quadro, para projetar rótulos HTML. */
  aposCamera?(palco: Palco, quadro: ContextoDoQuadro): void;
  descartar(): void;
}

/** `montar` rejeita sem deixar nada na cena: limpa o que criou antes de rejeitar. */
export interface Capitulo {
  id: CapituloId;
  montar(palco: Palco): Promise<CenaDoCapitulo>;
}

/** Camada única, global, atualizada a cada quadro antes dos capítulos (a nebulosa). Montada antes deles. */
export interface CamadaGlobal {
  atualizar(quadro: ContextoDoQuadro, tempo: number, dt: number): void;
  descartar(): void;
}

export interface DefinicaoDaCamada {
  montar(palco: Palco): Promise<CamadaGlobal>;
}
