import {
  decidirPortao,
  type EstadoDoPortao,
  type EventoDoPortao,
  PORTAO_ABERTO,
  PORTAO_FECHADO,
  PRAZO_DO_PORTAO_MS,
  rotuloDoPortao,
} from './portao-da-sala';

/**
 * Portão vivo da sala, compartilhado entre o núcleo 3D (que o arma, avisa a montagem, a desistência, a queda e as
 * âncoras, e lê a espera) e as paradas (que cortam a rolagem no mergulho, avisam as intenções e consomem `seguir`).
 * Antes de o 3D subir ele está aberto e `html[data-sala]` não existe.
 */
export const portaoDaSala: { estado: EstadoDoPortao; seguir: boolean } = { estado: PORTAO_ABERTO, seguir: false };

let prazo: number | null = null;

const escrever = () => {
  const rotulo = rotuloDoPortao(portaoDaSala.estado);
  const raiz = document.documentElement;
  if (raiz.dataset.sala !== rotulo) raiz.dataset.sala = rotulo;
};

/** Fecha o portão (o 3D subiu com a rolagem antes da sala): `data-sala='carregando'`. */
export function armarPortaoDaSala(): void {
  portaoDaSala.estado = PORTAO_FECHADO;
  portaoDaSala.seguir = false;
  escrever();
}

/** Aplica um evento (`decidirPortao`), grava `data-sala`, agenda o prazo na 1ª intenção e marca `seguir` quando abre com espera. */
export function avisarPortaoDaSala(evento: EventoDoPortao): void {
  const antes = portaoDaSala.estado;
  const decisao = decidirPortao(antes, evento);
  portaoDaSala.estado = decisao.estado;
  if (decisao.seguir) portaoDaSala.seguir = true;
  if (antes.intencaoEm === null && decisao.estado.intencaoEm !== null && decisao.estado.fase !== 'aberto') {
    prazo = window.setTimeout(() => {
      prazo = null;
      avisarPortaoDaSala({ tipo: 'tempo', agora: performance.now() });
    }, PRAZO_DO_PORTAO_MS + 20);
  }
  if (decisao.estado.fase === 'aberto' && prazo !== null) {
    window.clearTimeout(prazo);
    prazo = null;
  }
  if (antes !== decisao.estado) escrever();
}
