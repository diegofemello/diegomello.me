import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FICHAS } from '../../conteudo/ids';
import { MAPA_DA_SALA, MODELOS, QUADROS_DA_SALA } from './mapa';

const PASTA = join(process.cwd(), 'public', 'modelos');
const TETO_EM_BYTES = 1.9 * 1024 * 1024;

describe('modelos da sala no disco', () => {
  it('os 9 arquivos existem em public/modelos', () => {
    expect(MODELOS).toHaveLength(9);
    for (const modelo of MODELOS) expect(existsSync(join(PASTA, `${modelo}.glb`)), `${modelo}.glb`).toBe(true);
  });

  it('somam no máximo 1,9 MB', () => {
    const total = MODELOS.reduce((soma, modelo) => {
      const caminho = join(PASTA, `${modelo}.glb`);
      return soma + (existsSync(caminho) ? statSync(caminho).size : 0);
    }, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(TETO_EM_BYTES);
  });
});

describe('mapa da sala', () => {
  it('cada ficha tem ao menos um objeto clicável: GLB do mapa ou objeto procedural declarado', () => {
    for (const ficha of FICHAS) {
      const noMapa = MAPA_DA_SALA.some((m) => m.ficha === ficha);
      const procedural = QUADROS_DA_SALA.some((q) => q.ficha === ficha);
      expect(noMapa || procedural, ficha).toBe(true);
    }
  });

  it('todo objeto procedural aponta para uma imagem que existe e, se assenta num modelo, ele está no mapa', () => {
    for (const quadro of QUADROS_DA_SALA) {
      expect(existsSync(join(process.cwd(), 'public', quadro.imagem.replace(/^\//, ''))), quadro.imagem).toBe(true);
      if (quadro.sobre) expect(MAPA_DA_SALA.some((m) => m.arquivo === quadro.sobre), quadro.ficha).toBe(true);
    }
    expect(QUADROS_DA_SALA.map((q) => q.ficha).sort()).toEqual(['pietro-leo', 'zed']);
  });

  it('usa só modelos conhecidos, cada um uma vez', () => {
    const arquivos = MAPA_DA_SALA.map((m) => m.arquivo);
    expect(new Set(arquivos).size).toBe(arquivos.length);
    expect([...arquivos].sort()).toEqual([...MODELOS].sort());
  });
});
