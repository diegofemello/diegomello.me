/**
 * Contrato do site com a API do Bit (`https://api.bitinho.com`). Os tipos espelham, à mão, o que o db publica em
 * `src/api/controllers/portfolio.controller.ts` e `src/core/portfolio/entrada-portfolio.util.ts`; o site nunca importa
 * do db. Mudou lá, muda aqui (`docs/afetados.mjs` da raiz do workspace aponta o acoplamento).
 *
 * Rotas: `GET /portfolio/numeros` (6 chaves exatas, cache de 1 h) e `POST /portfolio/perguntas`
 * (200 `{ resposta }`; 400 `entrada_invalida`; 429 limite; 503 `indisponivel`).
 */

export const BASE_API = 'https://api.bitinho.com';

/** Prazo do `GET /portfolio/numeros`; estourou, o site segue com os valores do build. */
export const PRAZO_MS = 4_000;

/**
 * Prazo do `POST /portfolio/perguntas`. O servidor espera 15 s pelo Claude e repete uma vez, então o pior caso passa
 * de 30 s; o cliente só desiste depois disso (35 s) para não cortar uma resposta que ainda vem.
 */
export const PRAZO_PERGUNTA_MS = 35_000;

/**
 * Chave única do chat "pergunte sobre mim". Ligada em 20/12, com o aviso de privacidade (`chat.aviso`, PT e EN)
 * validado pelo dono e a chave da Anthropic no servidor. Para desligar: troque para `false`; nada mais muda.
 */
export const CHAT_LIGADO = true;

export type IdiomaDaApi = 'pt' | 'en';

export interface NumerosDoPortfolio {
  comandos: number;
  grupos: number;
  lancamentosEconomia: number;
  itensColecionados: number;
  sugestoes: number;
  atualizadoEm: string;
}

export interface TurnoDoHistorico {
  papel: 'visitante' | 'site';
  texto: string;
}

export interface EntradaDaPergunta {
  pergunta: string;
  idioma: IdiomaDaApi;
  historico?: readonly TurnoDoHistorico[];
}

export type ResultadoDaPergunta =
  | { tipo: 'resposta'; texto: string }
  | { tipo: 'limite' }
  | { tipo: 'indisponivel' }
  | { tipo: 'invalida' };

/** Turnos do histórico que seguem ao servidor: os últimos. */
export const MAX_TURNOS = 4;
/** Teto de cada turno do histórico, por papel; o site corta antes de reenviar. */
export const MAX_CARACTERES_DO_TURNO: Readonly<Record<TurnoDoHistorico['papel'], number>> = { visitante: 280, site: 700 };
/** Limite que o servidor aceita para a pergunta (aparada), em no máximo `MAX_LINHAS_DA_PERGUNTA` linhas. */
export const MAX_CARACTERES_DA_PERGUNTA = 280;
export const MAX_LINHAS_DA_PERGUNTA = 4;
/** Único número do limite na interface: `maxlength` do campo e o texto de pergunta inválida. */
export const LIMITE_DA_PERGUNTA_NA_TELA = MAX_CARACTERES_DA_PERGUNTA;
