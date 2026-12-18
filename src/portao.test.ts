import { describe, expect, it } from 'vitest';
import { contarPalavras, donoRevisouEn, fichaRevisada } from './portao';

const modulo = (fichas: Record<string, unknown>) => ({ conteudo: { sala: { fichas } } });

describe('fichaRevisada', () => {
  it('lê o valor da própria ficha, não o de uma vizinha', () => {
    const m = modulo({ diego: { revisadaPeloDono: false }, sol: { revisadaPeloDono: true } });
    expect(fichaRevisada(m, 'diego')).toBe(false);
    expect(fichaRevisada(m, 'sol')).toBe(true);
  });
  it('módulo ou ficha ausente é falso', () => {
    expect(fichaRevisada(undefined, 'diego')).toBe(false);
    expect(fichaRevisada(modulo({}), 'diego')).toBe(false);
  });
});

describe('donoRevisouEn', () => {
  it('exige conteudo.revisao.dono verdadeiro', () => {
    expect(donoRevisouEn({ conteudo: { revisao: { dono: true } } })).toBe(true);
    expect(donoRevisouEn({ conteudo: { revisao: { dono: false } } })).toBe(false);
    expect(donoRevisouEn(undefined)).toBe(false);
  });
});

describe('contarPalavras', () => {
  it('ignora o frontmatter', () => {
    expect(contarPalavras('---\ntitulo: a b c\n---\num dois três')).toBe(3);
    expect(contarPalavras('---\r\ntitulo: a b c\r\n---\r\num dois três')).toBe(3);
  });
});