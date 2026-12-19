import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { temMetadados, verificarMarca } from './check-marca.mjs';

const script = fileURLToPath(new URL('./check-marca.mjs', import.meta.url));
const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const TERMOS =['Termo Proibido', 'Café Proibido'];

function achar(conteudo) {
  return verificarMarca(TERMOS, [{ caminho: 'x.html', conteudo }]);
}

function criarProjeto(arquivos) {
  const raiz = mkdtempSync(join(tmpdir(), 'marca-'));
  for (const [rel, conteudo] of Object.entries(arquivos)) {
    const alvo = join(raiz, rel);
    mkdirSync(dirname(alvo), { recursive: true });
    writeFileSync(alvo, conteudo);
  }
  return raiz;
}

function rodar(raiz, env = {}) {
  const r = spawnSync(process.execPath, [script], {
    cwd: raiz,
    encoding: 'utf8',
    env: {
      ...process.env,
      MARCA_TERMOS: 'Termo Proibido',
      MARCA_TERMOS_LOCAL: 'nao-existe.local',
      CI: '',
      ...env,
    },
  });
  return { status: r.status, saida: `${r.stdout}${r.stderr}` };
}

describe('termo partido ou escondido', () => {
  it.each([
    '<strong>Termo</strong> Proibido',
    'Ter<span>mo Proibido</span>',
    'Termo&nbsp;Proibido',
    'Termo\u00A0Proibido',
    'Termo\n      Proibido',
    'Ter\u00ADmo Proibido',
    'Te\u200Brmo Proibido',
    'Termo<br>Proibido',
    'Caf&eacute; Proibido',
    'Caf&#233; Proibido',
    'Caf&#xe9; Proibido',
    '"Caf\\u00e9 Proibido"',
    '"Caf\\xe9 Proibido"',
  ])('acha em %j', (texto) => {
    expect(achar(`<p>${texto}</p>`).length).toBeGreaterThan(0);
  });

  it('não acha texto limpo com marcação', () => {
    expect(achar('<p><strong>Texto</strong> limpo&nbsp;aqui</p>').length).toBe(0);
  });
});

describe('telefone em formatos variados', () => {
  it.each([
    '21 9 9876-5432',
    '21.99876.5432',
    '(21) 99876.5432',
    '(21) 99876–5432',
    '021 99876-5432',
    'https://wa.me/5521998765432',
  ])('acha %s', (telefone) => {
    expect(achar(`ligue ${telefone} já`).length).toBe(1);
  });

  it.each(['4.288 sugestões', '2015–2026', '2026-12-18', '1.330', 'CEP 20040-020'])(
    'não confunde %s',
    (texto) => {
      expect(achar(`veja ${texto} aqui`).length).toBe(0);
    },
  );
});

describe('CLI varre tudo que o git publicaria', () => {
  it('acha em src, em public e em dist com extensões fora da lista antiga', () => {
    const raiz = criarProjeto({
      'src/pt.ts': 'export const x = "Termo Proibido";',
      'public/contato.vcf': 'TEL:(21) 99876-5432',
      'public/site.webmanifest': '{"name":"Termo Proibido"}',
      'dist/a.css': '/* Termo Proibido */',
    });
    const r = rodar(raiz);
    expect(r.status).toBe(1);
    for (const nome of ['pt.ts', 'contato.vcf', 'site.webmanifest', 'a.css']) {
      expect(r.saida).toContain(nome);
    }
  });

  it('ignora o teste da catraca e binários, e só conta o que leu', () => {
    const raiz = criarProjeto({
      'src/ok.ts': 'export const ok = 1;',
      'scripts/check-marca.test.mjs': 'const t = "Termo Proibido";',
      'public/fonte.woff2': Buffer.from([0, 1, 2, 3]),
    });
    const r = rodar(raiz);
    expect(r.status).toBe(0);
    expect(r.saida).toMatch(/: 1 arquivos varridos/);
  });

  it('chunk js do dist: aceita a constante 2^32 do three e barra telefone de verdade', () => {
    const constante = `export const f=(t)=>(t>>>0)/${2 ** 32};`;
    const ok = rodar(criarProjeto({ 'dist/_astro/tres.js': constante }));
    expect(ok.saida).toContain('nenhuma violação');
    expect(ok.status).toBe(0);
    const ruim = rodar(criarProjeto({ 'dist/_astro/tres.js': `${constante} const t="21 98765-4321";` }));
    expect(ruim.status).toBe(1);
    expect(ruim.saida).toContain('possível telefone');
  });

  it('barra imagem com metadados em qualquer pasta e aceita a limpa', async () => {
    const base = sharp({ create: { width: 8, height: 8, channels: 3, background: '#123456' } });
    const com = await base.clone().withMetadata().jpeg().toBuffer();
    const sem = await base.clone().jpeg().toBuffer();
    const ruim = rodar(criarProjeto({ 'src/foto.jpg': com }));
    expect(ruim.status).toBe(1);
    expect(ruim.saida).toContain('foto.jpg');
    expect(rodar(criarProjeto({ 'src/foto.jpg': sem })).status).toBe(0);
  });

  it('falha com mensagem clara quando o pdf não abre ou é criptografado', () => {
    const cru = rodar(criarProjeto({ 'public/a.pdf': '%PDF-1.4\n(Termo Proibido) Tj\n%%EOF' }));
    expect(cru.status).toBe(1);
    expect(cru.saida).toContain('a.pdf');
    expect(cru.saida).toContain('não foi possível extrair');
    const opaco = rodar(
      criarProjeto({
        'public/b.pdf':
          '%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode /Length 5 >>\nstream\nxxxxx\nendstream\nendobj\n%%EOF',
      }),
    );
    expect(opaco.status).toBe(1);
    expect(opaco.saida).toContain('não foi possível extrair');
    const cripto = rodar(
      criarProjeto({ 'public/c.pdf': readFileSync(join(fixtures, 'limpo.pdf'), 'latin1').replace('/Root 1 0 R', '/Root 1 0 R /Encrypt 9 0 R') }),
    );
    expect(cripto.status).toBe(1);
    expect(cripto.saida).toContain('não foi possível extrair');
  });
});

describe('pdf: a regra roda só sobre o texto extraído', () => {
  const pdf = (nome) => criarProjeto({ [`public/${nome}`]: readFileSync(join(fixtures, nome)) });

  it('não dá falso positivo com números nos bytes do pdf (xref, coordenadas)', () => {
    const r = rodar(pdf('limpo.pdf'));
    expect(r.saida).toContain('1 arquivos varridos, nenhuma violação');
    expect(r.status).toBe(0);
  });

  it('acha termo em texto codificado e comprimido', () => {
    const r = rodar(pdf('termo-escondido.pdf'));
    expect(r.status).toBe(1);
    expect(r.saida).toContain('termo-escondido.pdf');
    expect(r.saida).toContain('termo "termo proibido"');
  });

  it('acha telefone em texto codificado e comprimido', () => {
    const r = rodar(pdf('telefone-escondido.pdf'));
    expect(r.status).toBe(1);
    expect(r.saida).toContain('possível telefone');
  });

  it('acha termo nos metadados do documento', () => {
    const r = rodar(pdf('metadado-pessoal.pdf'));
    expect(r.status).toBe(1);
    expect(r.saida).toContain('metadado-pessoal.pdf');
  });

  it('o texto das fixtures não é varrido pela catraca do próprio projeto', () => {
    const raiz = criarProjeto({ 'scripts/fixtures/telefone-escondido.pdf': readFileSync(join(fixtures, 'telefone-escondido.pdf')) });
    expect(rodar(raiz).status).toBe(0);
  });
});

describe('sigilo e integridade da lista', () => {
  it('com CI o termo não aparece na saída, só o número', () => {
    const raiz = criarProjeto({ 'src/pt.ts': 'const x = "Termo Proibido";' });
    const r = rodar(raiz, { CI: 'true' });
    expect(r.status).toBe(1);
    expect(r.saida.toLowerCase()).not.toContain('termo proibido');
    expect(r.saida).toContain('termo #1');
  });

  it.each(['Termo Proib\u00C3\u00A9', 'Termo Proib\uFFFDdo', 'Aten\u00C3\u00A7\u00C3\u00A3o'])(
    'recusa lista corrompida %j',
    (termos) => {
      const r = rodar(criarProjeto({ 'src/ok.ts': 'x' }), { MARCA_TERMOS: termos });
      expect(r.status).toBe(1);
      expect(r.saida).toContain('lista corrompida');
    },
  );
});

describe('temMetadados com comentário JPEG', () => {
  it('conta o marcador COM', async () => {
    const sem = await sharp({
      create: { width: 8, height: 8, channels: 3, background: '#123456' },
    })
      .jpeg()
      .toBuffer();
    const com = Buffer.concat([
      sem.subarray(0, 2),
      Buffer.from([0xff, 0xfe, 0x00, 0x05, 0x61, 0x62, 0x63]),
      sem.subarray(2),
    ]);
    expect(temMetadados(sem, 'jpeg')).toBe(false);
    expect(temMetadados(com, 'jpeg')).toBe(true);
  });
});