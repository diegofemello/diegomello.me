import { describe, expect, it } from 'vitest';
import {
  abreTeclado,
  decidirDigitacao,
  DIGITACAO_PARADA,
  ESPERA_DA_SAIDA_MS,
  type EstadoDaDigitacao,
  type EventoDaDigitacao,
  FOLGA_DA_ALTURA_CHEIA_PX,
  PRAZO_DA_SAIDA_MS,
} from './digitacao';

const CHEIA = 844;
const TECLADO = 508;
const aplicar = (estado: EstadoDaDigitacao, ...eventos: EventoDaDigitacao[]) => {
  let atual = { estado, mudanca: null as 'ligou' | 'desligou' | null };
  for (const evento of eventos) atual = decidirDigitacao(atual.estado, evento);
  return atual;
};
const relogio = (agora: number, alturaVisual = CHEIA) => ({ tipo: 'relogio', agora, alturaVisual, alturaCheia: CHEIA }) as const;

describe('decidirDigitacao: entrar, ficar e sair do modo digitação', () => {
  it('foco num campo de texto liga o modo; foco em outra coisa não', () => {
    expect(decidirDigitacao(DIGITACAO_PARADA, { tipo: 'foco', campo: true, agora: 10 })).toMatchObject({
      estado: { ligado: true, saidaEm: null },
      mudanca: 'ligou',
    });
    expect(decidirDigitacao(DIGITACAO_PARADA, { tipo: 'foco', campo: false, agora: 10 })).toMatchObject({
      estado: { ligado: false },
      mudanca: null,
    });
  });

  it('digitando, o relógio nunca desliga, nem com a altura cheia', () => {
    const ligado = aplicar(DIGITACAO_PARADA, { tipo: 'foco', campo: true, agora: 0 }).estado;
    expect(aplicar(ligado, relogio(5000), relogio(60_000, TECLADO))).toMatchObject({ estado: { ligado: true }, mudanca: null });
  });

  it('desfoco: espera 300 ms e a altura visual de volta à cheia para desligar', () => {
    const saindo = aplicar(DIGITACAO_PARADA, { tipo: 'foco', campo: true, agora: 0 }, { tipo: 'desfoco', agora: 100 });
    expect(saindo).toMatchObject({ estado: { ligado: true, saidaEm: 100 }, mudanca: null });
    expect(decidirDigitacao(saindo.estado, relogio(100 + ESPERA_DA_SAIDA_MS - 1))).toMatchObject({ estado: { ligado: true }, mudanca: null });
    expect(decidirDigitacao(saindo.estado, relogio(100 + ESPERA_DA_SAIDA_MS, CHEIA - FOLGA_DA_ALTURA_CHEIA_PX))).toMatchObject({
      estado: { ligado: false, saidaEm: null },
      mudanca: 'desligou',
    });
  });

  it('teclado ainda aberto depois do desfoco: segura até o prazo de 1 s e então desliga', () => {
    const saindo = aplicar(DIGITACAO_PARADA, { tipo: 'foco', campo: true, agora: 0 }, { tipo: 'desfoco', agora: 100 }).estado;
    expect(decidirDigitacao(saindo, relogio(100 + ESPERA_DA_SAIDA_MS, TECLADO))).toMatchObject({ estado: { ligado: true }, mudanca: null });
    expect(decidirDigitacao(saindo, relogio(100 + PRAZO_DA_SAIDA_MS - 1, TECLADO))).toMatchObject({ estado: { ligado: true }, mudanca: null });
    expect(decidirDigitacao(saindo, relogio(100 + PRAZO_DA_SAIDA_MS, TECLADO))).toMatchObject({ estado: { ligado: false }, mudanca: 'desligou' });
  });

  it('novo foco num campo antes do prazo cancela a saída, sem religar', () => {
    const volta = aplicar(
      DIGITACAO_PARADA,
      { tipo: 'foco', campo: true, agora: 0 },
      { tipo: 'desfoco', agora: 100 },
      { tipo: 'foco', campo: true, agora: 250 },
    );
    expect(volta).toMatchObject({ estado: { ligado: true, saidaEm: null }, mudanca: null });
    expect(decidirDigitacao(volta.estado, relogio(5000))).toMatchObject({ estado: { ligado: true }, mudanca: null });
  });

  it('foco num botão depois do desfoco não cancela a saída nem adia o prazo', () => {
    const saindo = aplicar(
      DIGITACAO_PARADA,
      { tipo: 'foco', campo: true, agora: 0 },
      { tipo: 'desfoco', agora: 100 },
      { tipo: 'foco', campo: false, agora: 120 },
    );
    expect(saindo).toMatchObject({ estado: { ligado: true, saidaEm: 100 }, mudanca: null });
  });

  it('parado, desfoco e relógio não fazem nada', () => {
    expect(aplicar(DIGITACAO_PARADA, { tipo: 'desfoco', agora: 5 }, relogio(9000))).toMatchObject({ estado: DIGITACAO_PARADA, mudanca: null });
  });
});

describe('abreTeclado: o que conta como campo de texto', () => {
  it.each([
    ['input', 'text', false, false, true],
    ['input', '', false, false, true],
    ['input', 'search', false, false, true],
    ['input', 'email', false, false, true],
    ['input', 'number', false, false, true],
    ['textarea', null, false, false, true],
    ['div', null, true, false, true],
    ['input', 'checkbox', false, false, false],
    ['input', 'submit', false, false, false],
    ['input', 'range', false, false, false],
    ['button', null, false, false, false],
    ['a', null, false, false, false],
    ['input', 'text', false, true, false],
    ['textarea', null, false, true, false],
  ] as const)('%s[type=%s] editavel=%s somenteLeitura=%s -> %s', (tag, tipo, editavel, somenteLeitura, esperado) => {
    expect(abreTeclado(tag, tipo, editavel, somenteLeitura)).toBe(esperado);
  });
});
