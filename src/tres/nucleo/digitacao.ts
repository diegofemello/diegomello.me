/**
 * Modo digitação: com um campo de texto em foco, o teclado virtual encolhe a janela (ou só a área visível) e o
 * navegador rola para mostrar o campo. Enquanto o modo está ligado, o encaixe da rolagem fica desligado e nada remede a
 * página pelo `resize`. `saidaEm` guarda o último desfoco: o modo só desliga depois de `ESPERA_DA_SAIDA_MS` com a
 * altura visual de volta à cheia (o teclado fechou), ou no prazo `PRAZO_DA_SAIDA_MS`.
 */
export interface EstadoDaDigitacao {
  readonly ligado: boolean;
  /** `performance.now()` do desfoco com o modo ligado; `null` com um campo de texto em foco. */
  readonly saidaEm: number | null;
}

/**
 * `foco`: `focusin` (`campo` diz se o alvo abre teclado de texto); `desfoco`: `focusout`; `relogio`: conferência da
 * saída, com a altura visual atual e a cheia (medida ao ligar).
 */
export type EventoDaDigitacao =
  | { readonly tipo: 'foco'; readonly campo: boolean; readonly agora: number }
  | { readonly tipo: 'desfoco'; readonly agora: number }
  | { readonly tipo: 'relogio'; readonly agora: number; readonly alturaVisual: number; readonly alturaCheia: number };

export interface DecisaoDaDigitacao {
  readonly estado: EstadoDaDigitacao;
  /** `ligou` e `desligou` acontecem uma vez cada por digitação; quem chama congela e solta a página nelas. */
  readonly mudanca: 'ligou' | 'desligou' | null;
}

export const DIGITACAO_PARADA: EstadoDaDigitacao = { ligado: false, saidaEm: null };
export const ESPERA_DA_SAIDA_MS = 300;
export const PRAZO_DA_SAIDA_MS = 1000;
/** Diferença de altura que ainda conta como "cheia" (a barra de endereço que some e volta). */
export const FOLGA_DA_ALTURA_CHEIA_PX = 100;

export function decidirDigitacao(estado: EstadoDaDigitacao, evento: EventoDaDigitacao): DecisaoDaDigitacao {
  const fica: DecisaoDaDigitacao = { estado, mudanca: null };
  switch (evento.tipo) {
    case 'foco':
      if (!evento.campo) return fica;
      if (!estado.ligado) return { estado: { ligado: true, saidaEm: null }, mudanca: 'ligou' };
      return estado.saidaEm === null ? fica : { estado: { ligado: true, saidaEm: null }, mudanca: null };
    case 'desfoco':
      return estado.ligado && estado.saidaEm === null ? { estado: { ligado: true, saidaEm: evento.agora }, mudanca: null } : fica;
    case 'relogio': {
      if (!estado.ligado || estado.saidaEm === null) return fica;
      const passou = evento.agora - estado.saidaEm;
      const cheia = evento.alturaVisual >= evento.alturaCheia - FOLGA_DA_ALTURA_CHEIA_PX;
      return (passou >= ESPERA_DA_SAIDA_MS && cheia) || passou >= PRAZO_DA_SAIDA_MS ? { estado: DIGITACAO_PARADA, mudanca: 'desligou' } : fica;
    }
  }
}

const TIPOS_DE_TEXTO = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number']);

/** O elemento abre teclado de texto: `textarea`, `contenteditable` ou `input` de texto, sem `readonly`. */
export function abreTeclado(tag: string, tipo: string | null, editavel: boolean, somenteLeitura: boolean): boolean {
  if (editavel) return true;
  if (somenteLeitura) return false;
  if (tag === 'textarea') return true;
  return tag === 'input' && TIPOS_DE_TEXTO.has((tipo ?? '').toLowerCase());
}
