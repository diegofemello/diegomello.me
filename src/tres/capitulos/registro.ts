import type { CapituloId } from '../../conteudo/ids';
import type { Capitulo, DefinicaoDaCamada } from '../nucleo/tipos';

/** Capítulos 3D por id, carregados sob demanda. Id ausente = a seção fica só com o HTML. */
export const REGISTRO: Partial<Record<CapituloId, () => Promise<Capitulo>>> = {
  abertura: async () => (await import('./abertura')).capitulo,
  bit: async () => (await import('./bit')).capitulo,
  harness: async () => (await import('./harness')).capitulo,
  firjan: async () => (await import('./firjan')).capitulo,
  numeros: async () => (await import('./numeros')).capitulo,
  trajetoria: async () => (await import('./trajetoria')).capitulo,
  mergulho: async () => (await import('./mergulho')).capitulo,
  sala: async () => (await import('./sala')).capitulo,
};

/** Preparo opcional por id: baixa o que pesa (texturas) a um capítulo de distância, sem tocar no palco. */
export const PREPAROS: Partial<Record<CapituloId, () => Promise<void>>> = {
  mergulho: async () => {
    await (await import('./mergulho')).preparar();
  },
};

/** Solta o que o preparo reteve, quando o 3D cai antes (ou sem) a montagem do capítulo. */
export const SOLTAMENTOS: Partial<Record<CapituloId, () => Promise<void>>> = {
  mergulho: async () => {
    (await import('./mergulho')).soltarImagens();
  },
};

/** Camada global opcional, montada uma vez antes dos capítulos: a nebulosa de partículas. */
export const CAMADA: (() => Promise<DefinicaoDaCamada>) | null = async () => (await import('../particulas/nebulosa')).camada;
