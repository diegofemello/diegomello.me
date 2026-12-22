import type { Vetor } from '../tres/particulas/formas';

export type BlocoId = 'whatsapp' | 'discord' | 'gateway' | 'rabbit' | 'api' | 'mongo' | 'media' | 'pwa';

/**
 * Bloco do diagrama no plano do chão do `arquitetura()` do perfil do GitHub (`scripts/gerar.mjs`): canto em
 * (`x`, `y`), largura `w` ao longo de x, fundo `d` ao longo de y e altura `h`, na unidade do desenho isométrico.
 */
export interface Bloco {
  id: BlocoId;
  nome: string;
  sub: { pt: string; en: string };
  cor: string;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  /** Número vivo da placa: a chave de `[data-numero]` na página e a unidade que segue o número. */
  vivo?: { chave: ChaveDaPlaca; unidade: { pt: string; en: string } };
}

type ChaveDaPlaca = 'comandos' | 'grupos';

/** Peça do subtítulo da placa; `chave` marca o número que os dados vivos (`vivos.ts`) trocam depois. */
export interface PecaDoSubtitulo {
  texto: string;
  chave?: ChaveDaPlaca;
}

/**
 * Subtítulo da placa do bloco no idioma da página. Bloco com `vivo` usa o número que a página já mostra
 * (`numeroNaPagina`, lido do `[data-numero]` da mesma chave) e o marca com a chave; sem ele, fica o texto do build.
 */
export function subtituloDaPlaca(bloco: Bloco, idioma: 'pt' | 'en', numeroNaPagina: string | null): PecaDoSubtitulo[] {
  const numero = numeroNaPagina?.trim();
  if (!bloco.vivo || !numero) return [{ texto: bloco.sub[idioma] }];
  return [{ texto: numero, chave: bloco.vivo.chave }, { texto: ` ${bloco.vivo.unidade[idioma]}` }];
}

/** Cabo `[de, para, cor]`, no sentido da mensagem: os pacotes andam de `de` para `para`. */
export type Cabo = readonly [BlocoId, BlocoId, string];

const COR = {
  ceu: '#38bdf8',
  argila: '#f0915f',
  ouro: '#facc15',
  violeta: '#a78bfa',
  rosa: '#fb7185',
  menta: '#34d399',
} as const;

/** Os 8 blocos, com os valores do perfil (commit `bd50643`). */
export const ARQ: readonly Bloco[] = [
  {
    id: 'whatsapp',
    nome: 'WhatsApp',
    sub: { pt: '49 grupos', en: '49 groups' },
    vivo: { chave: 'grupos', unidade: { pt: 'grupos', en: 'groups' } },
    cor: COR.menta,
    x: 0,
    y: 0,
    w: 2,
    d: 2,
    h: 1.2,
  },
  { id: 'discord', nome: 'Discord', sub: { pt: 'servidor', en: 'server' }, cor: COR.violeta, x: 0, y: 4.2, w: 2, d: 2, h: 1.2 },
  {
    id: 'gateway',
    nome: 'gateway',
    sub: { pt: 'NestJS · sessões', en: 'NestJS · sessions' },
    cor: COR.ceu,
    x: 5.2,
    y: 2.1,
    w: 2,
    d: 2,
    h: 1.9,
  },
  { id: 'rabbit', nome: 'RabbitMQ', sub: { pt: 'filas + DLQ', en: 'queues + DLQ' }, cor: COR.argila, x: 3.9, y: -3.1, w: 2, d: 2, h: 1 },
  {
    id: 'api',
    nome: 'API',
    sub: { pt: '410 comandos', en: '410 commands' },
    vivo: { chave: 'comandos', unidade: { pt: 'comandos', en: 'commands' } },
    cor: COR.violeta,
    x: 13.2,
    y: 1.9,
    w: 2.4,
    d: 2.4,
    h: 2.6,
  },
  { id: 'mongo', nome: 'MongoDB', sub: { pt: '3 bancos', en: '3 databases' }, cor: COR.menta, x: 13.4, y: 6.6, w: 2, d: 2, h: 1.1 },
  {
    id: 'media',
    nome: 'media',
    sub: { pt: 'imagens em canvas', en: 'canvas images' },
    cor: COR.rosa,
    x: 13.4,
    y: -3.6,
    w: 2,
    d: 2,
    h: 1.4,
  },
  { id: 'pwa', nome: 'PWA', sub: { pt: 'Angular + Ionic', en: 'Angular + Ionic' }, cor: COR.ouro, x: 18.6, y: 2.6, w: 1.2, d: 1.6, h: 3.2 },
];

/**
 * Fluxo real (conferido no código do bot): o gateway entrega cada mensagem direto à API (TCP); a resposta volta
 * API → RabbitMQ → gateway.
 */
export const LIG: readonly Cabo[] = [
  ['whatsapp', 'gateway', COR.menta],
  ['discord', 'gateway', COR.violeta],
  ['gateway', 'api', COR.ceu],
  ['api', 'rabbit', COR.argila],
  ['rabbit', 'gateway', COR.argila],
  ['api', 'mongo', COR.menta],
  ['api', 'media', COR.rosa],
  ['api', 'pwa', COR.ouro],
];

/** Altura (Y) dos cabos no chão do diagrama. */
export const ALTURA_DO_CABO = 0.012;

/** Conversão do plano do chão para o espaço 3D (a do protótipo): escala e centro (em x e y do chão). */
export const ESCALA_DO_CHAO = 0.6;
export const CENTRO_DO_CHAO: readonly [number, number] = [9.9, 2.5];

export interface BlocoNoEspaco {
  /** Centro da base, no chão (Y = 0). */
  centro: Vetor;
  largura: number;
  altura: number;
  profundidade: number;
}

/**
 * O bloco no espaço do diagrama: x do chão vira X = (x + w/2 − 9,9)·0,6; y do chão vira Z = (y + d/2 − 2,5)·0,6
 * (no isométrico do perfil, x e y do chão são os eixos X e Z do three); a base fica em Y = 0 e o topo em
 * Y = h·0,6; largura, altura e fundo também na escala 0,6.
 */
export function blocoNoEspaco(bloco: Bloco): BlocoNoEspaco {
  const [cx, cz] = CENTRO_DO_CHAO;
  return {
    centro: [(bloco.x + bloco.w / 2 - cx) * ESCALA_DO_CHAO, 0, (bloco.y + bloco.d / 2 - cz) * ESCALA_DO_CHAO],
    largura: bloco.w * ESCALA_DO_CHAO,
    altura: bloco.h * ESCALA_DO_CHAO,
    profundidade: bloco.d * ESCALA_DO_CHAO,
  };
}
