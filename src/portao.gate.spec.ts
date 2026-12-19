import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPITULOS_3D, CASOS, FICHAS } from './conteudo/ids';
import { contarPalavras, donoRevisouEn, fichaRevisada } from './portao';

const raiz = process.cwd();
const caminho = (...partes: string[]) => join(raiz, ...partes);
const ler = (...partes: string[]) => readFileSync(caminho(...partes), 'utf8');

const modulos = import.meta.glob<Record<string, unknown>>('./conteudo/{pt,en}.ts');

async function carregar(nome: 'pt' | 'en'): Promise<Record<string, unknown> | undefined> {
  const importar = modulos[`./conteudo/${nome}.ts`];
  return importar ? await importar() : undefined;
}

describe('portão de itens do site', () => {
  describe.each(CAPITULOS_3D)('capítulo 3D %s', (id) => {
    it('tem src/tres/capitulos/<id>.ts exportando capitulo', () => {
      const arquivo = caminho('src', 'tres', 'capitulos', `${id}.ts`);
      expect(existsSync(arquivo)).toBe(true);
      expect(readFileSync(arquivo, 'utf8')).toMatch(/export\s+(const|function)\s+capitulo\b/);
    });
  });

  describe.each(CASOS)('caso %s', (id) => {
    it.each(['pt', 'en'])('tem texto em %s com 400 palavras ou mais', (idioma) => {
      const arquivo = caminho('src', 'content', 'casos', idioma, `${id}.md`);
      expect(existsSync(arquivo)).toBe(true);
      expect(contarPalavras(readFileSync(arquivo, 'utf8'))).toBeGreaterThanOrEqual(400);
    });
  });

  describe.each(FICHAS)('ficha %s', (id) => {
    it('existe revisada pelo dono em pt.ts e en.ts', async () => {
      expect(fichaRevisada(await carregar('pt'), id)).toBe(true);
      expect(fichaRevisada(await carregar('en'), id)).toBe(true);
    });
    it('tem foto em public/fotos', () => {
      const pasta = caminho('public', 'fotos');
      const achou = ['webp', 'avif', 'jpg', 'png'].some((ext) => existsSync(join(pasta, `${id}.${ext}`)));
      expect(achou).toBe(true);
    });
  });

  it('en.ts foi revisado pelo dono', async () => {
    expect(donoRevisouEn(await carregar('en'))).toBe(true);
  });

  it('existe src/dados/numeros.ts exportando buscarNumeros', () => {
    const arquivo = caminho('src', 'dados', 'numeros.ts');
    expect(existsSync(arquivo)).toBe(true);
    expect(readFileSync(arquivo, 'utf8')).toMatch(/export\s+(async\s+)?(const|function)\s+buscarNumeros\b/);
  });

  it('existe src/dados/perguntas.ts exportando perguntar', () => {
    const arquivo = caminho('src', 'dados', 'perguntas.ts');
    expect(existsSync(arquivo)).toBe(true);
    expect(readFileSync(arquivo, 'utf8')).toMatch(/export\s+(async\s+)?(const|function)\s+perguntar\b/);
  });

  it('robots.txt libera os buscadores (sem Disallow: /)', () => {
    const robots = ler('public', 'robots.txt');
    expect(robots).not.toMatch(/^\s*Disallow:\s*\/\s*$/m);
    expect(robots).toMatch(/^Sitemap:\s*https:\/\/diegomello\.me\/sitemap-index\.xml\s*$/m);
  });

  it('nenhum cabeçalho global manda os buscadores não indexar', () => {
    const config = ler('public', 'staticwebapp.config.json');
    expect(config).not.toMatch(/X-Robots-Tag/i);
  });
});
