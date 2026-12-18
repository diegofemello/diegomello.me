import { describe, expect, it } from 'vitest';
import { rotaEquivalente } from './rotas';

describe('rotaEquivalente', () => {
  it('PT para EN acrescenta o prefixo', () => {
    expect(rotaEquivalente('/bit', 'en')).toBe('/en/bit');
  });
  it('EN para PT remove o prefixo', () => {
    expect(rotaEquivalente('/en/bit', 'pt')).toBe('/bit');
  });
  it('raiz PT para EN', () => {
    expect(rotaEquivalente('/', 'en')).toBe('/en/');
  });
  it('raiz EN sem barra final para PT', () => {
    expect(rotaEquivalente('/en', 'pt')).toBe('/');
  });
  it('raiz EN para o mesmo idioma não muda', () => {
    expect(rotaEquivalente('/en/', 'en')).toBe('/en/');
  });
});