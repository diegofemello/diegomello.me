import type { CapituloId } from '../../conteudo/ids';
import type { Capitulo } from '../nucleo/tipos';

/**
 * Capítulos 3D por id, carregados sob demanda. Só `abertura` está registrada, com o capítulo de TESTE da T6;
 * a T7 em diante troca as entradas pelos capítulos reais.
 */
export const REGISTRO: Partial<Record<CapituloId, () => Promise<Capitulo>>> = {
  abertura: async () => (await import('./teste')).capituloDeTeste,
};
