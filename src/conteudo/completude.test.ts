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
  'Zed',
  'Rio de Janeiro',
  'altitude',
  'km',
  'Microsoft Azure Fundamentals (AZ-900)',
  'ITIL 4 Foundation',
  'Scrum Foundation Professional',
  'Claude 101 (Anthropic)',
  'Web Designer Developer',
  'BIT Studio',
  'ThreeAngGame',
  'Angular',
  'SVG',
  'Lottie',
  'Node.js',
  'AWS Lambda',
  'MCP',
  'Vitest',
  'Three.js',
  'WebSocket',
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

interface Caso {
  titulo: string;
  resumo: string;
  rotulos: string[];
  blocos: string[];
  corpo: string;
}

/** Lê frontmatter e corpo de um estudo de caso; os blocos do corpo saem sem `<figure>` e sem bloco de código. */
function lerCaso(markdown: string): Caso {
  const partes = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(markdown);
  const frente = partes?.[1] ?? '';
  const corpo = (partes?.[2] ?? markdown).trim();
  const valores = (chave: string) =>
    [...frente.matchAll(new RegExp(`^\\s*(?:-\\s+)?${chave}:\\s*(.*)$`, 'gm'))].map((m) =>
      (m[1] ?? '').trim().replace(/^'(.*)'$/, '$1'),
    );
  const blocos = corpo
    .replace(/^```[\s\S]*?^```[^\n]*$/gm, '')
    .split(/\r?\n\s*\r?\n/)
    .map((bloco) => bloco.replace(/\s+/g, ' ').trim())
    .filter((bloco) => bloco !== '' && !bloco.startsWith('<figure'));
  return { titulo: valores('titulo')[0] ?? '', resumo: valores('resumo')[0] ?? '', rotulos: valores('rotulo'), blocos, corpo };
}

/** O que o caso em inglês ainda repete do português: corpo, parágrafo, título, resumo ou rótulo da ficha. */
function repeticoes(pt: Caso, en: Caso): string[] {
  const achados: string[] = [];
  if (en.corpo === pt.corpo) achados.push('corpo igual ao do pt');
  if (en.titulo === pt.titulo) achados.push(`titulo: ${en.titulo}`);
  if (en.resumo === pt.resumo) achados.push(`resumo: ${en.resumo}`);
  en.rotulos.forEach((rotulo, indice) => {
    if (rotulo === pt.rotulos[indice] && !podeSerIgual(rotulo)) achados.push(`ficha.${indice}.rotulo: ${rotulo}`);
  });
  const doPt = new Set(pt.blocos);
  for (const bloco of en.blocos) {
    if (doPt.has(bloco)) achados.push(`parágrafo repetido: ${bloco}`);
  }
  return achados;
}

function amostra(t: { titulo: string; resumo: string; rotulo: string; p1: string; p2: string }): string {
  return [
    '---',
    `titulo: '${t.titulo}'`,
    `resumo: '${t.resumo}'`,
    'capitulo: bit',
    'ficha:',
    `  - rotulo: ${t.rotulo}`,
    '    valor: NestJS, MongoDB',
    '  - rotulo: Firjan',
    '    valor: desde 2021',
    '---',
    '',
    t.p1,
    '',
    '<figure>',
    '  <img src="/x.svg" alt="o mesmo diagrama" />',
    '</figure>',
    '',
    '```',
    'npm run build',
    '```',
    '',
    t.p2,
    '',
  ].join('\n');
}

const AMOSTRA_PT = {
  titulo: 'Título de exemplo',
  resumo: 'Resumo de exemplo',
  rotulo: 'Papel',
  p1: 'Primeiro parágrafo em português.',
  p2: 'Segundo parágrafo em português.',
};
const AMOSTRA_EN = {
  titulo: 'Sample title',
  resumo: 'Sample summary',
  rotulo: 'Role',
  p1: 'First paragraph in English.',
  p2: 'Second paragraph in English.',
};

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

  it('a checagem de tradução reprova a cópia do pt e o parágrafo copiado, e aceita figura, código e nome próprio', () => {
    const pt = lerCaso(amostra(AMOSTRA_PT));
    expect(pt.blocos).toEqual([AMOSTRA_PT.p1, AMOSTRA_PT.p2]);
    expect(repeticoes(pt, lerCaso(amostra(AMOSTRA_EN)))).toEqual([]);
    expect(repeticoes(pt, lerCaso(amostra(AMOSTRA_PT)))).toEqual([
      'corpo igual ao do pt',
      `titulo: ${AMOSTRA_PT.titulo}`,
      `resumo: ${AMOSTRA_PT.resumo}`,
      `ficha.0.rotulo: ${AMOSTRA_PT.rotulo}`,
      `parágrafo repetido: ${AMOSTRA_PT.p1}`,
      `parágrafo repetido: ${AMOSTRA_PT.p2}`,
    ]);
    expect(repeticoes(pt, lerCaso(amostra({ ...AMOSTRA_EN, p2: AMOSTRA_PT.p2 })))).toEqual([
      `parágrafo repetido: ${AMOSTRA_PT.p2}`,
    ]);
  });

  it.each(CASOS)('caso %s em en é tradução: corpo, parágrafos, título, resumo e rótulos da ficha diferem do pt', (id) => {
    const pt = lerCaso(readFileSync(join(pasta('pt'), `${id}.md`), 'utf8'));
    const en = lerCaso(readFileSync(join(pasta('en'), `${id}.md`), 'utf8'));
    expect(pt.blocos.length).toBeGreaterThan(3);
    expect(en.rotulos.length).toBeGreaterThan(1);
    expect(repeticoes(pt, en)).toEqual([]);
  });
});

describe('texto alternativo das prévias (og:image:alt): um por página e idioma, descrevendo só o que a imagem mostra', () => {
  const PAGINAS = ['home', ...CASOS];

  it.each(['pt', 'en'] as const)('em %s há um texto próprio e não genérico para a home e cada caso', (idioma) => {
    const alt = noCaminho(conteudoDe(idioma), ['meta', 'previaAlt']);
    expect(Object.keys(typeof alt === 'object' && alt !== null ? alt : {}).sort()).toEqual([...PAGINAS].sort());
    const textos = folhas(alt).map((f) => f.texto);
    expect(textos.every((t) => t.trim().length > 20)).toBe(true);
    expect(new Set(textos).size).toBe(PAGINAS.length);
    expect(textos.some((t) => /partículas\.$|particle scene\.$/.test(t))).toBe(false);
  });

  it('o texto em en é tradução, não cópia do pt', () => {
    const pt = folhas(noCaminho(conteudoDe('pt'), ['meta', 'previaAlt']));
    const en = folhas(noCaminho(conteudoDe('en'), ['meta', 'previaAlt']));
    expect(pt.map((f) => f.texto)).not.toEqual(en.map((f) => f.texto));
    for (const f of pt) expect(en.find((e) => e.caminho.join() === f.caminho.join())?.texto).not.toBe(f.texto);
  });
});
