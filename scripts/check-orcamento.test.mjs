import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { avaliarOrcamento, medir, medirHomes } from './check-orcamento.mjs';

const gz = (conteudo) => gzipSync(conteudo, { level: 9 }).length;

function fixture(arquivos) {
  const dist = mkdtempSync(join(tmpdir(), 'orcamento-'));
  for (const [relativo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(dist, relativo)), { recursive: true });
    writeFileSync(join(dist, relativo), conteudo);
  }
  return dist;
}

const FONTE = randomBytes(5000);
const FONTE_EN = randomBytes(9000);
const HTML = '<!doctype html><html><head><link rel="stylesheet" href="/_astro/a.css"></head><body><p>oi</p><script type="module" src="/_astro/entrada.js"></script></body></html>';
const CSS = "@font-face{font-family:X;src:url('/fontes/f.woff2') format('woff2')}body{color:red}";
const ENTRADA = 'import"./a.js";const t=()=>import("./tres.js");t();';
const BASE = {
  'index.html': HTML,
  '_astro/a.css': CSS,
  'fontes/f.woff2': FONTE,
  '_astro/entrada.js': ENTRADA,
  '_astro/a.js': 'export const a=1;'.repeat(50),
  '_astro/tres.js': randomBytes(8000),
};

describe('medir', () => {
  it('primeira tela = HTML + CSS + fonte do @font-face, sem o JS', () => {
    const m = medir(fixture(BASE));
    expect(m.primeiraTela).toBe(gz(Buffer.from(HTML)) + gz(Buffer.from(CSS)) + gz(FONTE));
  });

  it('import() dinâmico vai para pacote3d e o import estático fica no JS inicial', () => {
    const m = medir(fixture(BASE));
    expect(m.jsInicial).toBe(gz(Buffer.from(ENTRADA)) + gz(Buffer.from(BASE['_astro/a.js'])));
    expect(m.pacote3d).toBe(gz(BASE['_astro/tres.js']));
  });

  it('referência local do HTML que não existe no dist reprova, dizendo qual', () => {
    const { ['_astro/a.css']: _css, ...semCss } = BASE;
    expect(() => medir(fixture(semCss))).toThrow(/a\.css/);
  });

  it('fonte referenciada pelo CSS que sumiu reprova, dizendo qual', () => {
    const { ['fontes/f.woff2']: _fonte, ...semFonte } = BASE;
    expect(() => medir(fixture(semFonte))).toThrow(/f\.woff2/);
  });

  it('import estático de JS que sumiu reprova', () => {
    const { ['_astro/a.js']: _js, ...semJs } = BASE;
    expect(() => medir(fixture(semJs))).toThrow(/a\.js/);
  });
});

describe('medirHomes', () => {
  it('mede PT e EN e vale a maior de cada medida', () => {
    const htmlEn = HTML.replace('/fontes/f.woff2', '/fontes/f.woff2');
    const cssEn = "@font-face{font-family:X;src:url('/fontes/f-en.woff2') format('woff2')}";
    const dist = fixture({
      ...BASE,
      'en/index.html': htmlEn.replace('/_astro/a.css', '/_astro/en.css'),
      '_astro/en.css': cssEn,
      'fontes/f-en.woff2': FONTE_EN,
    });
    const m = medirHomes(dist);
    const pt = medir(dist, 'index.html');
    const en = medir(dist, 'en/index.html');
    expect(en.primeiraTela).toBeGreaterThan(pt.primeiraTela);
    expect(m.primeiraTela).toBe(en.primeiraTela);
    expect(Object.keys(m.paginas)).toEqual(['index.html', 'en/index.html']);
  });

  it('lista os bytes gzip de cada fonte', () => {
    const m = medirHomes(fixture({ ...BASE, 'en/index.html': HTML }));
    expect(m.fontes['fontes/f.woff2']).toBe(gz(FONTE));
  });
});

const ruido = (n) => randomBytes(n).toString('hex');
const CAPITULOS = [
  { id: 'um', modulo: 'cap1' },
  { id: 'dois', modulo: 'cap2' },
];
const POR_CAPITULO = {
  ...BASE,
  '_astro/entrada.js': 'import"./a.js";const t=()=>import(`./cap1.H1.js`);const u=()=>import(`./cap2.H2.js`);const n=()=>import("./nucleo.js");',
  '_astro/cap1.H1.js': `import"./exclusivo1.js";import"./comum.js";/*${ruido(900)}*/`,
  '_astro/cap2.H2.js': `import"./comum.js";/*${ruido(700)}*/`,
  '_astro/exclusivo1.js': `/*${ruido(1200)}*/`,
  '_astro/comum.js': `/*${ruido(2000)}*/`,
  '_astro/nucleo.js': `import"./comum.js";/*${ruido(500)}*/`,
};
const gzDe = (dist, nome) => gz(readFileSync(join(dist, '_astro', nome)));

describe('teto por capítulo', () => {
  it('capítulo = chunk de entrada + fecho exclusivo; compartilhado e órfão vão para o núcleo', () => {
    const dist = fixture(POR_CAPITULO);
    const m = medir(dist, 'index.html', CAPITULOS);
    expect(m.capitulos.um).toBe(gzDe(dist, 'cap1.H1.js') + gzDe(dist, 'exclusivo1.js'));
    expect(m.capitulos.dois).toBe(gzDe(dist, 'cap2.H2.js'));
    expect(m.pacote3d).toBe(gzDe(dist, 'comum.js') + gzDe(dist, 'nucleo.js') + gzDe(dist, 'tres.js'));
  });

  it('chunk de capítulo inflado acima do teto reprova, dizendo o capítulo', () => {
    const dist = fixture({ ...POR_CAPITULO, '_astro/exclusivo1.js': randomBytes(41_000), 'en/index.html': HTML });
    const estouros = avaliarOrcamento(medirHomes(dist, CAPITULOS));
    expect(estouros).toHaveLength(1);
    expect(estouros[0]).toMatch(/capítulo um:/);
  });

  it('chunk compartilhado inflado reprova no núcleo e não em capítulo', () => {
    const dist = fixture({ ...POR_CAPITULO, '_astro/comum.js': randomBytes(201_000), 'en/index.html': HTML });
    const estouros = avaliarOrcamento(medirHomes(dist, CAPITULOS));
    expect(estouros).toHaveLength(1);
    expect(estouros[0]).toMatch(/pacote3d \(núcleo 3D\)/);
  });

  it('controle: dentro dos tetos não aponta nada', () => {
    const dist = fixture({ ...POR_CAPITULO, 'en/index.html': HTML });
    expect(avaliarOrcamento(medirHomes(dist, CAPITULOS))).toEqual([]);
  });

  it('capítulo do registro sem chunk de entrada reprova, dizendo qual', () => {
    expect(() => medir(fixture(POR_CAPITULO), 'index.html', [{ id: 'x', modulo: 'inexistente' }])).toThrow(/inexistente/);
  });
});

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
