/** Chão visto de cima: `lado` metros por lado, centrado na origem, em `resolucao` × `resolucao` células (z cresce com a linha). */
export interface MapaDeContato {
  readonly lado: number;
  readonly resolucao: number;
  readonly valores: Float32Array;
}

export function criarMapaDeContato(lado: number, resolucao: number): MapaDeContato {
  return { lado, resolucao, valores: new Float32Array(resolucao * resolucao) };
}

/**
 * Marca no mapa os pontos (x, y, z seguidos, no espaço da sala) que estão até `alcance` acima de `chao`: quem encosta
 * no chão pesa 1 e o peso cai ao quadrado com a altura. Cada célula guarda o maior peso, então malha densa não escurece
 * mais que malha rala. Fora do chão, ignora.
 */
export function marcarContato(mapa: MapaDeContato, pontos: ArrayLike<number>, chao: number, alcance: number): void {
  const { lado, resolucao, valores } = mapa;
  for (let k = 0; k + 2 < pontos.length; k += 3) {
    const altura = (pontos[k + 1] ?? 0) - chao;
    if (altura > alcance || altura < -0.1) continue;
    const coluna = Math.floor(((pontos[k] ?? 0) / lado + 0.5) * resolucao);
    const linha = Math.floor(((pontos[k + 2] ?? 0) / lado + 0.5) * resolucao);
    if (coluna < 0 || linha < 0 || coluna >= resolucao || linha >= resolucao) continue;
    const perto = 1 - Math.max(0, altura) / alcance;
    const i = linha * resolucao + coluna;
    valores[i] = Math.max(valores[i] ?? 0, perto * perto);
  }
}

function borrarEixo(origem: Float32Array, destino: Float32Array, resolucao: number, raio: number, passo: number, salto: number): void {
  const janela = raio * 2 + 1;
  for (let faixa = 0; faixa < resolucao; faixa++) {
    const inicio = faixa * salto;
    const em = (i: number) => (i < 0 || i >= resolucao ? 0 : (origem[inicio + i * passo] ?? 0));
    let soma = 0;
    for (let i = -raio; i <= raio; i++) soma += em(i);
    for (let i = 0; i < resolucao; i++) {
      destino[inicio + i * passo] = soma / janela;
      soma += em(i + raio + 1) - em(i - raio);
    }
  }
}

/** Três passadas de média móvel nos dois eixos (perto de uma gaussiana), num vetor novo; fora do mapa vale 0. */
export function borrarContato(mapa: MapaDeContato, raio: number): Float32Array {
  const { resolucao } = mapa;
  const atual = mapa.valores.slice();
  const outro = new Float32Array(atual.length);
  for (let vez = 0; vez < 3; vez++) {
    borrarEixo(atual, outro, resolucao, raio, 1, resolucao);
    borrarEixo(outro, atual, resolucao, raio, resolucao, 1);
  }
  return atual;
}

/**
 * Opacidade (0 a 1) da sombra em cada célula: a mancha curta e escura de quem encosta no chão somada à larga e fraca
 * de quem está perto dele, com teto em `maximo`.
 */
export function sombraDeContato(mapa: MapaDeContato, maximo: number): Float32Array {
  const curta = borrarContato(mapa, Math.max(1, Math.round(mapa.resolucao * 0.008)));
  const larga = borrarContato(mapa, Math.max(2, Math.round(mapa.resolucao * 0.03)));
  return curta.map((valor, i) => Math.min(maximo, valor * 0.75 + (larga[i] ?? 0) * 0.9));
}
