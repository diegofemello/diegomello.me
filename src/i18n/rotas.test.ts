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
  it('preserva query e fragmento', () => {
    expect(rotaEquivalente('/en?x=1', 'pt')).toBe('/?x=1');
    expect(rotaEquivalente('/bit#sala', 'en')).toBe('/en/bit#sala');
    expect(rotaEquivalente('/en/bit/?a=b#c', 'pt')).toBe('/bit/?a=b#c');
  });
  it('raiz EN para o mesmo idioma não muda', () => {
    expect(rotaEquivalente('/en/', 'en')).toBe('/en/');
  });
});