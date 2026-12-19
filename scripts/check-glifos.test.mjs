import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { extrairConteudoCss, extrairTextoVisivel, verificarGlifos } from './check-glifos.mjs';

const script = fileURLToPath(new URL('./check-glifos.mjs', import.meta.url));
const raiz = fileURLToPath(new URL('..', import.meta.url));

const cobrir = (texto) => new Set([...texto].map((c) => c.codePointAt(0)));

describe('extrairTextoVisivel', () => {
  const html =
    '<!doctype html><html><head><title>Título ω</title><style>a{content:"Ω"}</style></head>' +
    '<body><p>Olá &amp; mundo &mdash; fim&hellip; &#8594; &#x20BF;</p><img alt="Figura ç" src="/x.png">' +
    '<script>var x = "β";</script><noscript>nada</noscript></body></html>';

  it('devolve o texto do corpo e o alt, com entidades decodificadas', () => {
    const texto = extrairTextoVisivel(html);
    expect(texto).toContain('Olá & mundo — fim… → ₿');
    expect(texto).toContain('Figura ç');
  });

  it('ignora script, style e o título da aba', () => {
    const texto = extrairTextoVisivel(html);
    expect(texto).not.toContain('Ω');
    expect(texto).not.toContain('β');
    expect(texto).not.toContain('ω');
  });
});

describe('extrairConteudoCss', () => {
  it('lê content com escape unicode e com texto literal', () => {
    const css = 'a::after{content:"\\2192"}b::before{content:\'→ ok\'}c{color:red}';
    expect(extrairConteudoCss(css)).toBe('→ → ok');
  });
});

describe('verificarGlifos', () => {
  const coberturas = { archivo: cobrir('abc'), mono: cobrir('abc') };

  it('sem caractere fora da cobertura não acusa nada', () => {
    expect(verificarGlifos({ 'index.html': 'abc a b c' }, coberturas, new Set())).toEqual([]);
  });

  it('acusa o caractere fora da cobertura, a página e as fontes que faltam', () => {
    const achados = verificarGlifos({ 'index.html': 'abc d' }, coberturas, new Set());
    expect(achados).toHaveLength(1);
    expect(achados[0]).toMatchObject({ caractere: 'd', paginas: ['index.html'] });
    expect(achados[0].fontes).toEqual(['archivo', 'mono']);
  });

  it('acusa o caractere que falta em só uma das fontes', () => {
    const achados = verificarGlifos({ 'index.html': 'abcd' }, { archivo: cobrir('abcd'), mono: cobrir('abc') }, new Set());
    expect(achados[0].fontes).toEqual(['mono']);
  });

  it('quedas aceitas explícitas não são acusadas', () => {
    expect(verificarGlifos({ 'index.html': 'abcd' }, coberturas, new Set(['d']))).toEqual([]);
  });

  it('espaço, quebra de linha e espaço sem quebra não contam', () => {
    expect(verificarGlifos({ 'index.html': 'a\u00A0b\n c\t' }, coberturas, new Set())).toEqual([]);
  });
});

function copiarDist() {
  const origem = join(raiz, 'dist');
  const destino = mkdtempSync(join(tmpdir(), 'glifos-'));
  cpSync(origem, destino, { recursive: true });
  return destino;
}

describe.skipIf(!existsSync(join(raiz, 'dist', 'index.html')) || !existsSync(join(raiz, 'scripts', 'fontes', 'cobertura.json')))(
  'CLI sobre o dist',
  () => {
    it('o dist atual passa', () => {
      const r = spawnSync(process.execPath, [script, '--dist', join(raiz, 'dist')], { encoding: 'utf8' });
      expect(r.status, r.stdout + r.stderr).toBe(0);
    });

    it('um caractere plantado fora da cobertura reprova', () => {
      const copia = copiarDist();
      const pagina = join(copia, 'index.html');
      writeFileSync(pagina, readFileSync(pagina, 'utf8').replace('</body>', '<p>\u03A9</p></body>'));
      const r = spawnSync(process.execPath, [script, '--dist', copia], { encoding: 'utf8' });
      expect(r.status).toBe(1);
      expect(r.stderr + r.stdout).toContain('U+03A9');
    });
  },
);
