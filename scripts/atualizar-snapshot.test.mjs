import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('./atualizar-snapshot.mjs', import.meta.url));
const pasta = mkdtempSync(join(tmpdir(), 'snapshot-'));

afterAll(() => rmSync(pasta, { recursive: true, force: true }));

const BOA = JSON.stringify({
  atualizadoEm: '2026-12-19T09:17:00Z',
  dias: [
    { data: '2026-12-17', n: 3 },
    { data: '2026-12-18', n: 0 },
    { data: '2026-12-19', n: 7 },
  ],
});

function rodar(nome, conteudo) {
  const arquivo = join(pasta, nome);
  if (conteudo !== null) writeFileSync(arquivo, conteudo);
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: { ...process.env, CONTRIBUICOES_URL: 'http://127.0.0.1:1/contribuicoes.json', CONTRIBUICOES_SNAPSHOT: arquivo },
  });
}

describe('atualizar-snapshot com o remoto fora do ar', () => {
  it('cópia anterior válida: mantém e sai com 0', () => {
    const r = rodar('boa.json', BOA);
    expect(r.status).toBe(0);
    expect(r.stderr).toContain('mantida a cópia anterior');
  });

  it('cópia anterior truncada: sai com 1', () => {
    const r = rodar('truncada.json', BOA.slice(0, 60));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('não serve');
  });

  it('cópia anterior em JSON válido mas fora do formato (dia faltando): sai com 1', () => {
    const r = rodar('buraco.json', JSON.stringify({ dias: [{ data: '2026-12-17', n: 1 }, { data: '2026-12-19', n: 1 }] }));
    expect(r.status).toBe(1);
  });

  it('sem cópia anterior: sai com 1', () => {
    const r = rodar('nao-existe.json', null);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('sem cópia anterior');
  });
});
