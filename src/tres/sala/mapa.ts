import type { FichaId } from '../../conteudo/ids';

export const MODELOS = [
  'cadeira',
  'diego-sentado',
  'luelen-sentada',
  'mesa-setup',
  'olaf-dormindo',
  'rack-switch',
  'sofa',
  'sol-dormindo',
  'sunny-brincando',
] as const;
export type ModeloId = (typeof MODELOS)[number];

export type Vetor3 = readonly [number, number, number];

export interface ModeloDaSala {
  arquivo: ModeloId;
  escala: number;
  posicao: Vetor3;
  giro: number;
  ficha: FichaId | null;
  grupo?: 'posto';
  tinta?: Vetor3;
}

/**
 * Objeto procedural clicável (sem GLB): `quadro` pendura na parede do fundo (`posicao` é o centro da moldura);
 * `retrato` é porta-retrato de mesa, que assenta no topo do modelo `sobre` (só o x/z vem do modelo).
 */
export interface QuadroDaSala {
  ficha: FichaId;
  tipo: 'quadro' | 'retrato';
  imagem: string;
  largura: number;
  altura: number;
  posicao: Vetor3;
  sobre?: ModeloId;
}

export const QUADROS_DA_SALA: readonly QuadroDaSala[] = [
  { ficha: 'zed', tipo: 'quadro', imagem: '/fotos/zed.webp', largura: 0.6, altura: 0.45, posicao: [-0.2, 2.55, -3.97] },
  { ficha: 'pietro-leo', tipo: 'retrato', imagem: '/fotos/pietro-leo.webp', largura: 0.32, altura: 0.24, posicao: [0.13, 0, 0], sobre: 'rack-switch' },
];

/** Cadeira e Diego formam um posto: o grupo gira e se move junto; as posições deles são locais ao grupo. */
export const GRUPO_DO_POSTO = { posicao: [-2.05, 0.15, -1.3] as Vetor3, giro: Math.PI - 0.3 };

/** Disposição da sala do protótipo (unidades do mundo da sala; o chão está em y = 0,15). */
export const MAPA_DA_SALA: readonly ModeloDaSala[] = [
  { arquivo: 'mesa-setup', escala: 3.7, posicao: [-2.1, 0.15, -3.13], giro: 0, ficha: null },
  { arquivo: 'rack-switch', escala: 2.6, posicao: [-3.62, 0.15, 0.6], giro: Math.PI / 2, ficha: null },
  { arquivo: 'sofa', escala: 3.4, posicao: [1.85, 0.15, -3.13], giro: 0, ficha: null },
  { arquivo: 'luelen-sentada', escala: 2.2, posicao: [1.1, 0.17, -2.47], giro: 0, ficha: 'luelen' },
  { arquivo: 'olaf-dormindo', escala: 1, posicao: [-0.72, 1.445, -3.1], giro: -0.35, ficha: 'olaf', tinta: [1.14, 1.1, 1.04] },
  { arquivo: 'sol-dormindo', escala: 0.85, posicao: [2.7, 1.03, -2.72], giro: -0.3, ficha: 'sol', tinta: [0.5, 0.56, 0.64] },
  { arquivo: 'sunny-brincando', escala: 1, posicao: [0.3, 0.19, 1.1], giro: 1.232, ficha: 'sunny' },
  { arquivo: 'cadeira', escala: 2.05, posicao: [0, 0, 0], giro: 0, ficha: 'diego', grupo: 'posto' },
  { arquivo: 'diego-sentado', escala: 2.55, posicao: [0, 0.07, 0.52], giro: -Math.PI / 2, ficha: 'diego', grupo: 'posto' },
];
