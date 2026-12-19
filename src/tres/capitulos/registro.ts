import type { CapituloId } from '../../conteudo/ids';
import type { Capitulo, DefinicaoDaCamada } from '../nucleo/tipos';

/** Capítulos 3D por id, carregados sob demanda. Id ausente = a seção fica só com o HTML. */
export const REGISTRO: Partial<Record<CapituloId, () => Promise<Capitulo>>> = {
  abertura: async () => (await import('./teste')).capituloDeTeste,
};

/** Camada global opcional, montada uma vez antes dos capítulos. */
export const CAMADA: (() => Promise<DefinicaoDaCamada>) | null = null;
