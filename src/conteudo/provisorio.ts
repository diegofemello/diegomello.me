import type { CapituloId, Idioma } from './ids';
import type { Conteudo } from './tipos';

export type PaginaId = 'bit' | 'harness' | 'firjan' | 'trajetoria';

export const PAGINAS: readonly PaginaId[] = ['bit', 'harness', 'firjan', 'trajetoria'];

export const TITULOS_PAGINA: Record<Idioma, Record<PaginaId, string>> = {
  pt: { bit: 'Bit', harness: 'Harness', firjan: 'Firjan', trajetoria: 'Trajetória' },
  en: { bit: 'Bit', harness: 'Harness', firjan: 'Firjan', trajetoria: 'Career' },
};

export const TITULOS_CAPITULO: Record<Idioma, Record<CapituloId, string>> = {
  pt: {
    abertura: 'Abertura',
    bit: 'Bit',
    harness: 'Harness',
    firjan: 'Firjan',
    numeros: 'Números',
    trajetoria: 'Trajetória',
    mergulho: 'Mergulho',
    sala: 'Sala',
    contato: 'Contato',
  },
  en: {
    abertura: 'Opening',
    bit: 'Bit',
    harness: 'Harness',
    firjan: 'Firjan',
    numeros: 'Numbers',
    trajetoria: 'Career',
    mergulho: 'Deep dive',
    sala: 'Room',
    contato: 'Contact',
  },
};

export const TEXTOS: Record<Idioma, { nome: string; cargo: string; provisorio: string; descricao: string; idiomaAlvo: string }> = {
  pt: {
    nome: 'Diego Mello',
    cargo: 'Tech Lead',
    provisorio: 'Texto provisório.',
    descricao: 'Portfólio de Diego Mello, Tech Lead.',
    idiomaAlvo: 'English',
  },
  en: {
    nome: 'Diego Mello',
    cargo: 'Tech Lead',
    provisorio: 'Placeholder text.',
    descricao: 'Portfolio of Diego Mello, Tech Lead.',
    idiomaAlvo: 'Português',
  },
};

/** Metade inglesa da 404 bilíngue até a T5 criar `en.ts` (que a substitui por `conteudo.naoEncontrada`). */
export const NAO_ENCONTRADA_EN: Conteudo['naoEncontrada'] = {
  titulo: 'Page not found',
  texto: 'This address does not exist or has moved.',
  voltar: 'Go to the English home page',
};