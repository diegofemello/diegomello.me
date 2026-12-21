export type Idioma = 'pt' | 'en';

export const CAPITULOS = [
  'abertura',
  'firjan',
  'trajetoria',
  'bit',
  'harness',
  'numeros',
  'mergulho',
  'sala',
  'contato',
] as const;
export type CapituloId = (typeof CAPITULOS)[number];

export const CAPITULOS_3D = CAPITULOS.filter((id) => id !== 'contato');

export const FICHAS = ['diego', 'luelen', 'olaf', 'sol', 'sunny', 'pietro-leo', 'zed'] as const;
export type FichaId = (typeof FICHAS)[number];

export const CASOS = ['firjan', 'trajetoria', 'bit', 'harness'] as const;
export type CasoId = (typeof CASOS)[number];