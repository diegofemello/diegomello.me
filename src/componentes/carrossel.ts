const limitar = (valor: number, minimo: number, maximo: number): number => Math.min(maximo, Math.max(minimo, valor));

/** Índice da foto anterior; na primeira foto fica nela, sem dar a volta. */
export function indiceAnterior(atual: number): number {
  return Math.max(0, atual - 1);
}

/** Índice da próxima foto; na última foto fica nela, sem dar a volta. */
export function indiceProximo(atual: number, total: number): number {
  return Math.min(Math.max(0, total - 1), atual + 1);
}

/** Foto mais perto da posição de rolagem do trilho (`scrollLeft`), dentro de `0..total-1`; largura zero vale a primeira. */
export function indiceDoDeslize(posicao: number, largura: number, total: number): number {
  if (largura <= 0 || total <= 0) return 0;
  return limitar(Math.round(posicao / largura), 0, total - 1);
}

/** Troca cada `{chave}` do modelo pelo valor de mesmo nome. */
export function preencher(modelo: string, valores: Readonly<Record<string, number>>): string {
  return modelo.replace(/\{(\w+)\}/g, (marcador, chave: string) => {
    const valor = valores[chave];
    return valor === undefined ? marcador : String(valor);
  });
}
