import { describe, expect, it } from 'vitest';
import {
  acumularPermanencia,
  desistiu,
  permaneceuOBastante,
  podeTentar,
  registrarFalha,
  type EstadoDeMontagem,
} from './montagem';

describe('política de tentativas de montagem', () => {
  it('sem falhas registradas, pode tentar', () => {
    expect(podeTentar(undefined, 0)).toBe(true);
    expect(desistiu(undefined)).toBe(false);
  });
  it('depois de uma falha, espera antes de tentar de novo', () => {
    const estado = registrarFalha(undefined, 1000);
    expect(estado.falhas).toBe(1);
    expect(podeTentar(estado, 1000)).toBe(false);
    expect(podeTentar(estado, estado.proximaEm)).toBe(true);
  });
  it('a espera cresce a cada falha', () => {
    const primeira = registrarFalha(undefined, 0);
    const segunda = registrarFalha(primeira, 0);
    expect(segunda.proximaEm).toBeGreaterThan(primeira.proximaEm);
  });
  it('desiste na terceira falha e nunca mais tenta', () => {
    let estado: EstadoDeMontagem | undefined;
    for (let i = 0; i < 2; i++) estado = registrarFalha(estado, 0);
    expect(desistiu(estado)).toBe(false);
    estado = registrarFalha(estado, 0);
    expect(estado.falhas).toBe(3);
    expect(desistiu(estado)).toBe(true);
    expect(podeTentar(estado, 10_000_000)).toBe(false);
  });
});

describe('permanência para montar (clique em âncora só atravessa)', () => {
  it('uma passagem rápida não basta para montar', () => {
    let permanencia = 0;
    for (let i = 0; i < 20; i++) permanencia = acumularPermanencia(permanencia, 1, 0.016);
    expect(permaneceuOBastante(permanencia)).toBe(false);
  });
  it('ficar perto por tempo suficiente monta', () => {
    let permanencia = 0;
    for (let i = 0; i < 40; i++) permanencia = acumularPermanencia(permanencia, 1, 0.016);
    expect(permaneceuOBastante(permanencia)).toBe(true);
  });
  it('sair do capítulo zera a permanência', () => {
    expect(acumularPermanencia(0.25, 0.2, 0.016)).toBe(0);
  });
});
