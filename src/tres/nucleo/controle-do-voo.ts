import { DURACAO_DO_VOO_MS } from './voo';

/** Quanto depois do fim do voo a reserva navega, caso o laço de quadros tenha parado. */
export const FOLGA_DA_RESERVA_MS = 250;

/** Quanto a página visível espera por uma navegação que não concluiu antes de se restaurar. */
export const ESPERA_DO_VIGIA_MS = 4000;

export interface DependenciasDoVoo {
  agendar(acao: () => void, ms: number): number;
  desagendar(id: number): void;
  navegar(href: string): void;
  visivel(): boolean;
  desfazer(): void;
}

export interface ControleDoVoo {
  /** Começa o voo para `href` e agenda a reserva; `false` se já há um voo. */
  iniciar(href: string): boolean;
  /** Destino do voo em andamento, ou `null`. */
  href(): string | null;
  /** Navega para o destino do voo, uma vez só. */
  concluir(): void;
  /** `pageshow`: só um retorno do bfcache zera o voo, cancela os temporizadores e restaura a página. */
  aoRestaurar(persistido: boolean): void;
  /** `pagehide`: cancela reserva e vigia, para não dispararem depois de a página voltar do bfcache. */
  aoSair(): void;
  /** `navigateerror`: a navegação falhou; zera o voo e restaura a página. */
  aoFalhar(): void;
  /** Clique em link durante o voo: qualquer destino que não seja o do voo cancela o voo. */
  aoCliqueEmLink(href: string): void;
  /** Zera o voo, cancela os temporizadores e restaura a página. */
  cancelar(): void;
}

/**
 * Estado do voo do "ver tudo": o destino, se a navegação já foi pedida, a reserva que navega mesmo sem quadros e o
 * vigia que devolve a página ao leitor se a navegação nunca concluir. Temporizador e navegação são injetados.
 */
export function criarControleDoVoo(deps: DependenciasDoVoo): ControleDoVoo {
  let destino: string | null = null;
  let navegou = false;
  let reserva: number | null = null;
  let vigia: number | null = null;

  const soltarTemporizadores = () => {
    if (reserva !== null) deps.desagendar(reserva);
    if (vigia !== null) deps.desagendar(vigia);
    reserva = null;
    vigia = null;
  };

  const cancelar = () => {
    soltarTemporizadores();
    destino = null;
    navegou = false;
    deps.desfazer();
  };

  const navegar = () => {
    if (destino === null || navegou) return;
    navegou = true;
    const alvo = destino;
    deps.navegar(alvo);
    if (vigia !== null) deps.desagendar(vigia);
    vigia = deps.agendar(() => {
      vigia = null;
      if (destino === alvo && deps.visivel()) cancelar();
    }, ESPERA_DO_VIGIA_MS);
  };

  return {
    iniciar(href) {
      if (destino !== null) return false;
      destino = href;
      navegou = false;
      reserva = deps.agendar(() => {
        reserva = null;
        if (destino === href) navegar();
      }, DURACAO_DO_VOO_MS + FOLGA_DA_RESERVA_MS);
      return true;
    },
    href: () => destino,
    concluir: navegar,
    aoRestaurar(persistido) {
      if (!persistido) return;
      cancelar();
    },
    aoSair: soltarTemporizadores,
    aoFalhar() {
      if (destino !== null) cancelar();
    },
    aoCliqueEmLink(href) {
      if (destino !== null && href !== destino) cancelar();
    },
    cancelar,
  };
}
