/** Traço de um componente, na célula de -0,5 a 0,5 (y para cima): polilinha (x, y seguidos) ou arco (voltas de 0 a 1). */
type Traco = readonly number[] | { x: number; y: number; raio: number; de?: number; ate?: number };

const caixa = (x0: number, y0: number, x1: number, y1: number): Traco => [x0, y0, x1, y0, x1, y1, x0, y1, x0, y0];
const linha = (x0: number, x1: number, y: number): Traco => [x0, y, x1, y];
const circulo = (x: number, y: number, raio: number): Traco => ({ x, y, raio });

/** Cápsula deitada: dois meios círculos e as duas retas. */
const capsula = (x0: number, x1: number, y: number, raio: number): Traco[] => [
  linha(x0 + raio, x1 - raio, y + raio),
  linha(x0 + raio, x1 - raio, y - raio),
  { x: x0 + raio, y, raio, de: 0.25, ate: 0.75 },
  { x: x1 - raio, y, raio, de: -0.25, ate: 0.25 },
];

/** Átomos: botão, avatar, caixa de seleção, chave, campo, letra, etiqueta, ícone de busca, controle deslizante e progresso. */
const ATOMOS: readonly (readonly Traco[])[] = [
  [...capsula(-0.5, 0.5, 0, 0.24), linha(-0.2, 0.2, 0)],
  [circulo(0, 0.14, 0.17), { x: 0, y: -0.48, raio: 0.38, de: 0.07, ate: 0.43 }],
  [caixa(-0.34, -0.34, 0.34, 0.34), [-0.18, 0.02, -0.04, -0.15, 0.2, 0.17]],
  [...capsula(-0.46, 0.46, 0, 0.26), circulo(0.2, 0, 0.15)],
  [caixa(-0.5, -0.2, 0.5, 0.2), [-0.38, -0.1, -0.38, 0.1]],
  [[-0.36, -0.4, 0, 0.42, 0.36, -0.4], linha(-0.22, 0.22, -0.1)],
  [[-0.46, 0.22, 0.2, 0.22, 0.46, 0, 0.2, -0.22, -0.46, -0.22, -0.46, 0.22], circulo(0.18, 0, 0.05)],
  [circulo(-0.08, 0.08, 0.28), [0.13, -0.13, 0.42, -0.42]],
  [linha(-0.5, 0.5, 0), circulo(0.12, 0, 0.16)],
  [{ x: 0, y: 0, raio: 0.38, de: -0.5, ate: 0.25 }],
];

/** Moléculas: cartão, busca, item de lista, abas, alerta, seletor, passos e paginação. */
const MOLECULAS: readonly (readonly Traco[])[] = [
  [caixa(-0.44, -0.46, 0.44, 0.46), linha(-0.44, 0.44, 0.06), linha(-0.3, 0.3, -0.12), linha(-0.3, 0.1, -0.28)],
  [...capsula(-0.5, 0.5, 0, 0.22), circulo(-0.26, 0.02, 0.09), [-0.2, -0.05, -0.12, -0.12]],
  [circulo(-0.32, 0, 0.17), linha(-0.05, 0.5, 0.12), linha(-0.05, 0.3, -0.12)],
  [[-0.5, 0.08, -0.5, 0.36, -0.14, 0.36, -0.14, 0.08], linha(-0.5, 0.5, 0.08), linha(-0.04, 0.18, 0.22), linha(0.28, 0.5, 0.22), linha(-0.5, 0.5, -0.4)],
  [caixa(-0.5, -0.28, 0.5, 0.28), circulo(-0.3, 0, 0.11), linha(-0.08, 0.38, 0.08), linha(-0.08, 0.22, -0.1)],
  [caixa(-0.46, 0.14, 0.46, 0.44), [0.18, 0.33, 0.27, 0.23, 0.36, 0.33], caixa(-0.46, -0.46, 0.46, 0.06), linha(-0.32, 0.2, -0.1), linha(-0.32, 0.08, -0.28)],
  [circulo(-0.38, 0, 0.12), linha(-0.26, -0.12, 0), circulo(0, 0, 0.12), linha(0.12, 0.26, 0), circulo(0.38, 0, 0.12)],
  [caixa(-0.5, -0.13, -0.24, 0.13), caixa(-0.13, -0.13, 0.13, 0.13), caixa(0.24, -0.13, 0.5, 0.13)],
];

/** Organismos: tabela, barras, diálogo, formulário, gráfico de linha, calendário, tela com menu lateral e rosca. */
const ORGANISMOS: readonly (readonly Traco[])[] = [
  [caixa(-0.5, -0.42, 0.5, 0.42), linha(-0.5, 0.5, 0.18), linha(-0.5, 0.5, -0.12), [-0.16, -0.42, -0.16, 0.42], [0.18, -0.42, 0.18, 0.42]],
  [[-0.48, 0.44, -0.48, -0.42, 0.5, -0.42], caixa(-0.34, -0.42, -0.16, -0.04), caixa(-0.04, -0.42, 0.14, 0.2), caixa(0.26, -0.42, 0.44, 0.4)],
  [caixa(-0.5, -0.42, 0.5, 0.42), [0.28, 0.32, 0.4, 0.2], [0.4, 0.32, 0.28, 0.2], linha(-0.36, 0.1, 0.24), linha(-0.36, 0.3, 0), caixa(0.08, -0.32, 0.4, -0.16)],
  [linha(-0.46, -0.16, 0.46), caixa(-0.46, 0.16, 0.46, 0.38), linha(-0.46, -0.1, 0.05), caixa(-0.46, -0.24, 0.46, -0.03), caixa(-0.46, -0.48, -0.02, -0.33)],
  [[-0.48, 0.44, -0.48, -0.42, 0.5, -0.42], [-0.4, -0.24, -0.18, 0.04, 0.02, -0.1, 0.24, 0.24, 0.46, 0.36]],
  [caixa(-0.44, -0.46, 0.44, 0.4), linha(-0.44, 0.44, 0.18), [-0.22, 0.32, -0.22, 0.48], [0.22, 0.32, 0.22, 0.48], circulo(-0.24, -0.02, 0.04), circulo(0, -0.02, 0.04), circulo(0.24, -0.02, 0.04), circulo(-0.24, -0.27, 0.04), circulo(0, -0.27, 0.04)],
  [caixa(-0.5, -0.42, 0.5, 0.42), [-0.2, -0.42, -0.2, 0.42], linha(-0.42, -0.28, 0.24), linha(-0.42, -0.28, 0.06), linha(-0.42, -0.28, -0.12), caixa(-0.08, 0.02, 0.38, 0.3), linha(-0.08, 0.38, -0.18)],
  [circulo(0, 0, 0.42), circulo(0, 0, 0.21), [0, 0.21, 0, 0.42], [0.18, -0.1, 0.36, -0.21]],
];

export const NIVEIS_DO_ATOMIC = [ATOMOS, MOLECULAS, ORGANISMOS] as const;
export type NivelDoAtomic = 0 | 1 | 2;

/** Quantos desenhos o nível tem. */
export const desenhosDoNivel = (nivel: NivelDoAtomic): number => NIVEIS_DO_ATOMIC[nivel].length;

interface Segmento {
  comprimento: number;
  em(t: number): readonly [number, number];
}

function segmentosDe(traco: Traco): Segmento[] {
  if ('raio' in traco) {
    const { x, y, raio, de = 0, ate = 1 } = traco;
    const em = (t: number) => {
      const angulo = (de + (ate - de) * t) * Math.PI * 2;
      return [x + Math.cos(angulo) * raio, y + Math.sin(angulo) * raio] as const;
    };
    return [{ comprimento: Math.abs(ate - de) * Math.PI * 2 * raio, em }];
  }
  const segmentos: Segmento[] = [];
  for (let k = 0; k + 3 < traco.length; k += 2) {
    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = traco.slice(k, k + 4);
    segmentos.push({ comprimento: Math.hypot(x1 - x0, y1 - y0), em: (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] });
  }
  return segmentos;
}

const emCache = new Map<string, { segmentos: Segmento[]; total: number }>();

function desenhoDe(nivel: NivelDoAtomic, desenho: number): { segmentos: Segmento[]; total: number } {
  const lista = NIVEIS_DO_ATOMIC[nivel];
  const indice = ((desenho % lista.length) + lista.length) % lista.length;
  const chave = `${nivel}|${indice}`;
  const guardado = emCache.get(chave);
  if (guardado) return guardado;
  const segmentos = (lista[indice] ?? []).flatMap(segmentosDe);
  const novo = { segmentos, total: segmentos.reduce((soma, s) => soma + s.comprimento, 0) };
  emCache.set(chave, novo);
  return novo;
}

/** Comprimento total dos traços do componente, em lados de célula. */
export const comprimentoDoComponente = (nivel: NivelDoAtomic, desenho: number): number => desenhoDe(nivel, desenho).total;

/**
 * Ponto do contorno do componente na fração `t` (0 a 1) do comprimento total dos traços dele, na célula de -0,5 a 0,5:
 * `t` igualmente espaçado dá traço de densidade uniforme.
 */
export function pontoDoComponente(nivel: NivelDoAtomic, desenho: number, t: number): readonly [number, number] {
  const { segmentos, total } = desenhoDe(nivel, desenho);
  let resto = Math.min(Math.max(t, 0), 1) * total;
  for (const segmento of segmentos) {
    if (resto <= segmento.comprimento) return segmento.em(segmento.comprimento > 0 ? resto / segmento.comprimento : 0);
    resto -= segmento.comprimento;
  }
  return segmentos.at(-1)?.em(1) ?? [0, 0];
}
