import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CASOS } from './ids';

const modulos = import.meta.glob<Record<string, unknown>>('./{pt,en}.ts', { eager: true });

function conteudoDe(nome: 'pt' | 'en'): unknown {
  const modulo = modulos[`./${nome}.ts`];
  return modulo === undefined ? undefined : modulo['conteudo'];
}

function filhos(valor: unknown): Array<[string, unknown]> {
  if (Array.isArray(valor)) return valor.map((item, indice) => [String(indice), item]);
  if (typeof valor === 'object' && valor !== null) return Object.entries(valor);
  return [];
}

function folhas(valor: unknown, caminho: readonly string[] = []): Array<{ caminho: string[]; texto: string }> {
  if (typeof valor === 'string') return [{ caminho: [...caminho], texto: valor }];
  return filhos(valor).flatMap(([chave, filho]) => folhas(filho, [...caminho, chave]));
}

function noCaminho(valor: unknown, caminho: readonly string[]): unknown {
  return caminho.reduce<unknown>((atual, chave) => filhos(atual).find(([k]) => k === chave)?.[1], valor);
}

/** Folhas que ficam iguais nos dois idiomas: nomes próprios, cargo em inglês no original e nomes de certificação. */
const IGUAIS_PERMITIDOS = new Set([
  'Diego Mello',
  'Tech Lead',
  'Bit',
  'Harness',
  'Firjan',
  'Diego',
  'Luelen',
  'Olaf',
  'Sol',
  'Sunny',
  'Microsoft Azure Fundamentals (AZ-900)',
  'ITIL 4 Foundation',
  'Scrum Foundation Professional',
  'Claude 101 (Anthropic)',
  'Web Designer Developer',
]);

const NUMERO = /^[\d.,\s+]+$/;
const URL_OU_CAMINHO = /^(https?:\/\/|\/)\S*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Campos que são identificador do código, não texto exibido. */
const CAMPOS_TECNICOS = new Set(['chave']);

function podeSerIgual(texto: string, caminho: readonly string[] = []): boolean {
  if (CAMPOS_TECNICOS.has(caminho[caminho.length - 1] ?? '')) return true;
  return IGUAIS_PERMITIDOS.has(texto) || NUMERO.test(texto) || URL_OU_CAMINHO.test(texto) || EMAIL.test(texto);
}

const pasta = (idioma: string) => join(process.cwd(), 'src', 'content', 'casos', idioma);
const titulosDe = (markdown: string) => (markdown.match(/^## /gm) ?? []).length;

describe('completude do inglês', () => {
  it('a lista de folhas do pt não está vazia', () => {
    expect(folhas(conteudoDe('pt')).length).toBeGreaterThan(80);
  });

  it('toda folha de texto do pt tem par não vazio no en', () => {
    const en = conteudoDe('en');
    const faltando = folhas(conteudoDe('pt'))
      .filter(({ caminho }) => {
        const par = noCaminho(en, caminho);
        return typeof par !== 'string' || par.trim() === '';
      })
      .map(({ caminho }) => caminho.join('.'));
    expect(faltando).toEqual([]);
  });

  it('nenhuma folha do en repete a do pt, salvo nomes próprios, números, URLs e e-mail', () => {
    const pt = conteudoDe('pt');
    const iguais = folhas(conteudoDe('en'))
      .filter(({ caminho, texto }) => noCaminho(pt, caminho) === texto && !podeSerIgual(texto, caminho))
      .map(({ caminho, texto }) => `${caminho.join('.')}: ${texto}`);
    expect(iguais).toEqual([]);
  });

  it('a exceção não engole texto comum', () => {
    expect(podeSerIgual('Fechar')).toBe(false);
    expect(podeSerIgual('Texto qualquer com 2 números')).toBe(false);
    expect(podeSerIgual('4.377')).toBe(true);
    expect(podeSerIgual('/fotos/x.webp')).toBe(true);
    expect(podeSerIgual('lancamentosEconomia', ['numeros', 'bit', '0', 'chave'])).toBe(true);
    expect(podeSerIgual('lancamentosEconomia', ['numeros', 'bit', '0', 'rotulo'])).toBe(false);
  });

  it.each(CASOS)('caso %s tem .md em pt e en com o mesmo número de títulos ##', (id) => {
    const pt = join(pasta('pt'), `${id}.md`);
    const en = join(pasta('en'), `${id}.md`);
    expect(existsSync(pt)).toBe(true);
    expect(existsSync(en)).toBe(true);
    const titulosPt = titulosDe(readFileSync(pt, 'utf8'));
    expect(titulosPt).toBeGreaterThan(0);
    expect(titulosDe(readFileSync(en, 'utf8'))).toBe(titulosPt);
  });
});
