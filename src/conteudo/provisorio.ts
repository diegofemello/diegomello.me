import type { CapituloId, Idioma } from './ids';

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

export const TEXTOS: Record<Idioma, { nome: string; cargo: string; provisorio: string; descricao: string; naoEncontrada: string; voltar: string; idiomaAlvo: string }> = {
  pt: {
    nome: 'Diego Mello',
    cargo: 'Tech Lead',
    provisorio: 'Texto provisório.',
    descricao: 'Portfólio de Diego Mello, Tech Lead.',
    naoEncontrada: 'Página não encontrada',
    voltar: 'Voltar ao início',
    idiomaAlvo: 'English',
  },
  en: {
    nome: 'Diego Mello',
    cargo: 'Tech Lead',
    provisorio: 'Placeholder text.',
    descricao: 'Portfolio of Diego Mello, Tech Lead.',
    naoEncontrada: 'Page not found',
    voltar: 'Back to start',
    idiomaAlvo: 'Português',
  },
};