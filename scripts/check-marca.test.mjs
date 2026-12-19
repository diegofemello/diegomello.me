import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { temMetadados, verificarMarca } from './check-marca.mjs';

const script = fileURLToPath(new URL('./check-marca.mjs', import.meta.url));

function achar(termos, conteudo) {
  return verificarMarca(termos, [{ caminho: 'x.html', conteudo }]);
}

describe('verificarMarca', () => {
  it('acha termo da lista sem diferenciar caixa nem acento', () => {
    expect(achar(['Termo Proibido'], 'um termo proibído aqui').length).toBe(1);
  });

  it('não acha quando o termo não aparece', () => {
    expect(achar(['Termo Proibido'], 'texto limpo').length).toBe(0);
  });

  it.each(['(21) 99876-5432', '+55 21 998765432', '21998765432'])(
    'acha telefone brasileiro %s',
    (telefone) => {
      expect(achar(['Termo Proibido'], `ligue ${telefone} já`).length).toBe(1);
    },
  );

  it.each(['4.288 sugestões', '2015–2026', '2026-12-18', '1.330'])(
    'não confunde %s com telefone',
    (texto) => {
      expect(achar(['Termo Proibido'], `veja ${texto} aqui`).length).toBe(0);
    },
  );
});

describe('telefone x número decimal de código', () => {
  it.each(['a*.0773993808+b', 'vec3( 0.0773993808 )', '3.141592653589793'])(
    'não acusa o decimal %s',
    (texto) => {
      expect(achar(['Termo Proibido'], texto).length).toBe(0);
    },
  );

  it.each(['(21) 98765-4321', '+55 21 98765 4321', '21987654321', 'fim.21987654321', 'tel: 21 3456-7890.'])(
    'continua acusando o telefone %s',
    (telefone) => {
      expect(achar(['Termo Proibido'], telefone).length).toBe(1);
    },
  );
});

describe('CLI', () => {
  it('lista de termos vazia sai com código 1', () => {
    const r = spawnSync(process.execPath, [script], {
      encoding: 'utf8',
      env: { ...process.env, MARCA_TERMOS: '', MARCA_TERMOS_LOCAL: 'nao-existe.local' },
    });
    expect(r.status).toBe(1);
    expect(r.stderr + r.stdout).toContain('lista de termos vazia');
  });
});

describe('temMetadados', () => {
  it('true com metadados e false sem', async () => {
    const base = sharp({
      create: { width: 8, height: 8, channels: 3, background: '#123456' },
    });
    const com = await base.clone().withMetadata().jpeg().toBuffer();
    const sem = await base.clone().jpeg().toBuffer();
    expect(temMetadados(com, 'jpeg')).toBe(true);
    expect(temMetadados(sem, 'jpeg')).toBe(false);
  });
});