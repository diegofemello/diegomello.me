/** Medidas das seções que viram etapas do 3D, em px do documento, na ordem da página. */
export interface GeometriaDaPagina {
  topos: readonly number[];
  alturas: readonly number[];
  alturaDocumento: number;
}

/**
 * `posicao`: etapa contínua de 0 a n-1 (inteira enquanto a seção é lida); `indice`: seção sob a referência;
 * `fracao`: 0 a 1 enquanto a seção `indice` está cheia, e 1 depois.
 */
export interface Estagio {
  posicao: number;
  fracao: number;
  indice: number;
  /** Fração bruta (0 a 1) da seção `indice` sob a referência, sem o patamar de leitura. */
  dentro: number;
}

const LIMITE_ABERTURA = 0.42;
const LIMITE_DEMAIS = 0.62;

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

/** Fração da seção em que a leitura termina e a transição para a próxima começa. */
export const limiteDeLeitura = (indice: number) => (indice === 0 ? LIMITE_ABERTURA : LIMITE_DEMAIS);

const suavizarTransicao = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Degrau suave (smoothstep) de 0 em `a` a 1 em `b`. */
export function suavizarDegrau(a: number, b: number, x: number): number {
  const t = limitar((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Ponto do documento que conduz o 3D: o meio da janela, que desce até a borda inferior nos últimos
 * meio-janelas de rolagem. No fim da página a referência chega ao fim do documento.
 */
export function referenciaDaRolagem(rolagem: number, alturaJanela: number, alturaDocumento: number): number {
  const maximo = alturaDocumento - alturaJanela;
  if (maximo <= 0) return alturaDocumento;
  const t = limitar((rolagem - (maximo - alturaJanela / 2)) / (alturaJanela / 2), 0, 1);
  return rolagem + alturaJanela * (0.5 + 0.5 * t);
}

/**
 * Etapa da rolagem. Cada seção fica parada no índice dela enquanto é lida (42% da abertura, 62% das demais),
 * depois transiciona para a próxima. A última seção fica fixa no índice dela, inclusive no fim do documento.
 */
export function estagioDaRolagem(geometria: GeometriaDaPagina, rolagem: number, alturaJanela: number): Estagio {
  const total = geometria.topos.length;
  if (total === 0) return { posicao: 0, fracao: 0, indice: 0, dentro: 0 };
  const ultimo = total - 1;
  const referencia = referenciaDaRolagem(rolagem, alturaJanela, geometria.alturaDocumento);
  for (let i = 0; i <= ultimo; i++) {
    const topo = geometria.topos[i] ?? 0;
    const altura = geometria.alturas[i] ?? 0;
    if (referencia >= topo + altura && i !== ultimo) continue;
    const dentro = altura > 0 ? limitar((referencia - topo) / altura, 0, 1) : 1;
    const limite = limiteDeLeitura(i);
    const fracao = Math.min(1, dentro / limite);
    if (i === ultimo) return { posicao: i, fracao, indice: i, dentro };
    return { posicao: i + suavizarTransicao(Math.max(0, (dentro - limite) / (1 - limite))), fracao, indice: i, dentro };
  }
  return { posicao: ultimo, fracao: 1, indice: ultimo, dentro: 1 };
}

/** Peso de cada seção: `max(0, 1 - |posicao - k|)`, com a posição presa entre 0 e total-1. */
export function pesosDasSecoes(posicao: number, total: number): number[] {
  const preso = Number.isFinite(posicao) ? limitar(posicao, 0, Math.max(total - 1, 0)) : 0;
  return Array.from({ length: total }, (_, k) => Math.max(0, 1 - Math.abs(preso - k)));
}
