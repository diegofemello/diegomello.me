import { describe, expect, it } from 'vitest';
import { avaliarOrcamento } from './check-orcamento.mjs';

const dentro = { primeiraTela: 90_000, jsInicial: 12_000, pacote3d: 180_000 };

describe('avaliarOrcamento', () => {
  it('não aponta nada quando tudo cabe nos tetos padrão', () => {
    expect(avaliarOrcamento(dentro)).toEqual([]);
  });
  it('o teto exato ainda cabe', () => {
    expect(avaliarOrcamento({ primeiraTela: 100_000, jsInicial: 30_000, pacote3d: 200_000 })).toEqual([]);
  });
  it('aponta só o teto estourado', () => {
    const estouros = avaliarOrcamento({ ...dentro, pacote3d: 200_001 });
    expect(estouros).toHaveLength(1);
    expect(estouros[0]).toMatch(/pacote3d/);
    expect(estouros[0]).toMatch(/200001/);
  });
  it('aponta cada estouro', () => {
    const estouros = avaliarOrcamento({ primeiraTela: 100_001, jsInicial: 30_001, pacote3d: 10 });
    expect(estouros).toHaveLength(2);
  });
  it('aceita tetos próprios', () => {
    const estouros = avaliarOrcamento(dentro, { primeiraTela: 1, jsInicial: 1_000_000, pacote3d: 1_000_000 });
    expect(estouros).toHaveLength(1);
    expect(estouros[0]).toMatch(/primeiraTela/);
  });
});
