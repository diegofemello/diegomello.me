/**
 * Fases do portão da sala: `fechado` (a rolagem termina na última parada do mergulho), `esperando` (uma intenção de
 * avançar foi barrada e o mergulho segue descendo por tempo) e `aberto` (a página segue até a sala e além; é final).
 */
export type FaseDoPortao = 'fechado' | 'esperando' | 'aberto';

export interface EstadoDoPortao {
  readonly fase: FaseDoPortao;
  /** `performance.now()` da 1ª intenção barrada; `null` sem intenção. */
  readonly intencaoEm: number | null;
  /** A cena da sala montou. */
  readonly montada: boolean;
}

/**
 * `intencao`: roda, tecla ou toque para a frente na última parada do mergulho; `prazo`: o relógio armado na 1ª intenção
 * disparou (vale como prazo vencido, sem medir de novo: `performance.now` grosso mediria menos e nada reagendaria); `pronta`: a
 * cena da sala montou; `desistiu`: a sala desistiu de montar; `estatico`: o 3D caiu; `ancora`: navegação (âncora,
 * restauração da rolagem ou do bfcache) para depois do mergulho.
 */
export type EventoDoPortao =
  | { readonly tipo: 'intencao'; readonly agora: number }
  | { readonly tipo: 'prazo' }
  | { readonly tipo: 'pronta' }
  | { readonly tipo: 'desistiu' }
  | { readonly tipo: 'estatico' }
  | { readonly tipo: 'ancora' };

export interface DecisaoDoPortao {
  readonly estado: EstadoDoPortao;
  /** O portão abriu agora com uma intenção pendente: a página segue até a 1ª parada da sala. */
  readonly seguir: boolean;
}

/** Depois da 1ª intenção barrada, o portão abre sozinho: o visitante nunca fica preso. */
export const PRAZO_DO_PORTAO_MS = 10_000;
export const PORTAO_FECHADO: EstadoDoPortao = { fase: 'fechado', intencaoEm: null, montada: false };
/** Sem portão (antes de o 3D subir): nada corta as paradas. */
export const PORTAO_ABERTO: EstadoDoPortao = { fase: 'aberto', intencaoEm: null, montada: false };

const abrir = (estado: EstadoDoPortao, seguir: boolean): DecisaoDoPortao => ({ estado: { ...estado, fase: 'aberto' }, seguir });

/**
 * Próximo estado do portão. A intenção barrada liga a espera (a 1ª fixa a hora do prazo); a sala montada, a desistência
 * dela e o prazo vencido abrem e, se havia espera, mandam seguir até a sala; âncora e queda do 3D abrem na hora, sem
 * seguir. Aberto é final: só registra que a sala montou.
 */
export function decidirPortao(estado: EstadoDoPortao, evento: EventoDoPortao): DecisaoDoPortao {
  const fica: DecisaoDoPortao = { estado, seguir: false };
  if (evento.tipo === 'pronta') {
    const montada = { ...estado, montada: true };
    return estado.fase === 'aberto' ? { estado: montada, seguir: false } : abrir(montada, estado.fase === 'esperando');
  }
  if (estado.fase === 'aberto') return fica;
  switch (evento.tipo) {
    case 'intencao':
      return { estado: { ...estado, fase: 'esperando', intencaoEm: estado.intencaoEm ?? evento.agora }, seguir: false };
    case 'prazo':
      return estado.intencaoEm !== null ? abrir(estado, true) : fica;
    case 'desistiu':
      return abrir(estado, estado.fase === 'esperando');
    case 'estatico':
    case 'ancora':
      return abrir(estado, false);
  }
}

/** Valor de `html[data-sala]`: `carregando` com o portão fechado (ou esperando), `pronta` com a sala montada, `livre` aberto sem ela. */
export type RotuloDoPortao = 'carregando' | 'pronta' | 'livre';

export function rotuloDoPortao(estado: EstadoDoPortao): RotuloDoPortao {
  if (estado.fase !== 'aberto') return 'carregando';
  return estado.montada ? 'pronta' : 'livre';
}

/**
 * Parâmetro da curva da câmera do mergulho onde a espera para de se aproximar: logo antes do clarão, que começa a 0,78
 * da descida (parâmetro ~0,903) e só a rolagem atravessa.
 */
export const LIMITE_DA_ESPERA = 0.89;
const RAPIDO_S = 1.5;
const LENTO_S = 8;
const PARTE_RAPIDA = 0.6;

/**
 * Parâmetro da curva da câmera `segundos` depois de a espera começar em `inicio` (o da última parada): uma aproximação
 * assintótica de `LIMITE_DA_ESPERA` (exponencial, a maior parte no 1º segundo e meio) somada a um movimento lento que
 * nunca para (hiperbólico). Sobe sempre e nunca chega ao limite; partindo dele ou além, fica onde está.
 */
export function parametroNaEspera(inicio: number, segundos: number): number {
  if (inicio >= LIMITE_DA_ESPERA) return inicio;
  const s = Math.max(0, segundos);
  const avanco = PARTE_RAPIDA * (1 - Math.exp(-s / RAPIDO_S)) + (1 - PARTE_RAPIDA) * (s / (s + LENTO_S));
  return inicio + (LIMITE_DA_ESPERA - inicio) * avanco;
}

/** As paradas do mergulho ficam abaixo de `indice + 0,1` (antes do clarão); além disso o portão fechado faria a página voltar. */
const ALEM_DAS_PARADAS_DO_MERGULHO = 0.1;

/** A posição (etapa contínua do 3D) já passou das paradas do mergulho: o clarão, a sala ou o fim da página. */
export function depoisDoMergulho(posicao: number, indiceDoMergulho: number): boolean {
  return indiceDoMergulho >= 0 && posicao > indiceDoMergulho + ALEM_DAS_PARADAS_DO_MERGULHO;
}

/** Quanto o toque precisa empurrar a página além da última parada do mergulho para contar como intenção de avançar. */
export const FOLGA_DA_INTENCAO_PX = 40;

export function ultrapassou(rolagem: number, ultimaParada: number): boolean {
  return rolagem > ultimaParada + FOLGA_DA_INTENCAO_PX;
}

const TECLAS_DE_AVANCO = new Set(['PageDown', 'ArrowDown', ' ', 'End']);

/** Tecla que rola a página para a frente: PageDown, seta para baixo, espaço (sem Shift) e End. */
export function teclaDeAvanco(tecla: string, shift: boolean): boolean {
  return TECLAS_DE_AVANCO.has(tecla) && !(tecla === ' ' && shift);
}
