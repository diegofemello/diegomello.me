/** O mínimo de um elemento para saber se ele está recortado (o `Element` do DOM serve). */
export interface Elo {
  readonly parentElement: Elo | null;
  readonly clientWidth: number;
  readonly clientHeight: number;
}

/**
 * Texto que só o leitor de tela vê: `elo` ou algum ancestral, até `raiz`, é uma caixa de 1 px (o recorte de `so-leitor`
 * e da lista da linha do tempo). Os retângulos desse texto existem no layout, mas não há nada na tela para proteger.
 */
export function soParaLeitor(elo: Elo | null, raiz: Elo): boolean {
  for (let atual = elo; atual && atual !== raiz; atual = atual.parentElement) {
    if (atual.clientWidth === 1 && atual.clientHeight === 1) return true;
  }
  return false;
}
