export interface PontoNaTela {
  x: number;
  y: number;
}

export interface MedidaDaCaixa {
  largura: number;
  altura: number;
}

/** Canto superior esquerdo (px) da caixa da leitura e de que lado do ponto ela ficou. */
export interface PosicaoDaLeitura {
  x: number;
  y: number;
  lado: 'direita' | 'esquerda' | 'abaixo';
}

/** Vão (px) entre o ponto e a caixa, onde corre o traço de 1 px. */
export const RECUO_DA_LEITURA = 40;
/** Altura (px) da primeira linha da caixa até o traço: a metade de uma linha de 12 px com entrelinha de 1,8. */
export const ALTURA_DO_TRACO = 11;
const MARGEM = 12;

/**
 * Onde pôr a leitura ("Rio de Janeiro · lat / lon" e a altitude) para ficar presa ao ponto projetado: à direita,
 * com o traço na altura da primeira linha; se não couber, à esquerda; se também não, embaixo e centralizada (janela
 * estreita). Sempre inteira dentro da janela; `null` se o ponto está fora dela (nada a que se prender).
 */
export function posicaoDaLeitura(ponto: PontoNaTela, caixa: MedidaDaCaixa, janela: MedidaDaCaixa): PosicaoDaLeitura | null {
  if (ponto.x < 0 || ponto.x > janela.largura || ponto.y < 0 || ponto.y > janela.altura) return null;
  const maximoY = Math.max(MARGEM, janela.altura - MARGEM - caixa.altura);
  const alinhada = Math.min(Math.max(ponto.y - ALTURA_DO_TRACO, MARGEM), maximoY);
  if (ponto.x + RECUO_DA_LEITURA + caixa.largura <= janela.largura - MARGEM) {
    return { x: ponto.x + RECUO_DA_LEITURA, y: alinhada, lado: 'direita' };
  }
  if (ponto.x - RECUO_DA_LEITURA - caixa.largura >= MARGEM) {
    return { x: ponto.x - RECUO_DA_LEITURA - caixa.largura, y: alinhada, lado: 'esquerda' };
  }
  const x = Math.min(Math.max(ponto.x - caixa.largura / 2, 8), Math.max(8, janela.largura - 8 - caixa.largura));
  return { x, y: Math.min(ponto.y + RECUO_DA_LEITURA * 0.7, maximoY), lado: 'abaixo' };
}

/**
 * Raio (unidades do espaço de recorte em y, o NDC) do disco que uma esfera de `raio` desenha a `distancia` do
 * olho: `focal` é o elemento [1][1] da matriz de projeção (já com o zoom). `Infinity` com o olho dentro da esfera.
 */
export function raioNaTelaDaEsfera(distancia: number, raio: number, focal: number): number {
  if (distancia <= raio) return Infinity;
  return (focal * raio) / Math.sqrt(distancia * distancia - raio * raio);
}
