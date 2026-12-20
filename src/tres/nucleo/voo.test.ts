import { describe, expect, it } from 'vitest';
import { DURACAO_DO_VOO_MS, deveVoar, progressoDoVoo } from './voo';

const simples = { ctrl: false, meta: false, shift: false, botao: 0 };

describe('deveVoar: só o clique simples, com movimento e 3D ligado, faz a câmera entrar na estrela', () => {
  it('clique simples no nível alto voa', () => {
    expect(deveVoar('alto', false, simples)).toBe(true);
  });

  it('clique simples no nível médio voa', () => {
    expect(deveVoar('medio', false, simples)).toBe(true);
  });

  it('nível estático navega direto', () => {
    expect(deveVoar('estatico', false, simples)).toBe(false);
  });

  it('menos movimento navega direto', () => {
    expect(deveVoar('alto', true, simples)).toBe(false);
  });

  it('Ctrl navega direto (aba nova)', () => {
    expect(deveVoar('alto', false, { ...simples, ctrl: true })).toBe(false);
  });

  it('Cmd (meta) navega direto', () => {
    expect(deveVoar('alto', false, { ...simples, meta: true })).toBe(false);
  });

  it('Shift navega direto (janela nova)', () => {
    expect(deveVoar('alto', false, { ...simples, shift: true })).toBe(false);
  });

  it('botão do meio e o direito navegam direto', () => {
    expect(deveVoar('alto', false, { ...simples, botao: 1 })).toBe(false);
    expect(deveVoar('alto', false, { ...simples, botao: 2 })).toBe(false);
  });
});

describe('progressoDoVoo: 0 a 1 em ~600 ms, suave nas pontas', () => {
  it('a duração é de 600 ms', () => {
    expect(DURACAO_DO_VOO_MS).toBe(600);
  });

  it('começa em 0 e termina em 1, sem passar', () => {
    expect(progressoDoVoo(0)).toBe(0);
    expect(progressoDoVoo(DURACAO_DO_VOO_MS)).toBe(1);
    expect(progressoDoVoo(DURACAO_DO_VOO_MS * 3)).toBe(1);
    expect(progressoDoVoo(-50)).toBe(0);
  });

  it('é monotônico e a meio caminho passa de 0 e não chega a 1', () => {
    const meio = progressoDoVoo(DURACAO_DO_VOO_MS / 2);
    expect(meio).toBeGreaterThan(0);
    expect(meio).toBeLessThan(1);
    expect(progressoDoVoo(DURACAO_DO_VOO_MS * 0.8)).toBeGreaterThan(meio);
  });
});
