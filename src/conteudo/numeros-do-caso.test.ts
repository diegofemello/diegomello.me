import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { numeroCurto } from '../dados/formato';
import { conteudo as en } from './en';
import { conteudo as pt } from './pt';
import type { Conteudo } from './tipos';

const IDIOMAS: ReadonlyArray<readonly ['pt' | 'en', Conteudo]> = [
  ['pt', pt],
  ['en', en],
];

const VIVO = /<span data-numero="(\w+)">([^<]*)<\/span>/g;

const lerCasoDoBit = (idioma: 'pt' | 'en') =>
  readFileSync(join(process.cwd(), 'src', 'content', 'casos', idioma, 'bit.md'), 'utf8');

const vivosDoTexto = (texto: string) => [...texto.matchAll(VIVO)].map((m) => ({ chave: m[1], texto: m[2] }));

const numerosDoBuild = (conteudo: Conteudo, idioma: 'pt' | 'en') =>
  new Map<string, string>(
    conteudo.numeros.bit.flatMap((item) => ('chave' in item ? [[item.chave, numeroCurto(item.valor, idioma)] as const] : [])),
  );

describe('números vivos no caso do Bit', () => {
  it.each(IDIOMAS)('em %s, comandos, grupos, lançamentos, itens e sugestões do texto são vivos', (idioma) => {
    expect(vivosDoTexto(lerCasoDoBit(idioma)).map((numero) => numero.chave).sort()).toEqual([
      'comandos',
      'comandos',
      'grupos',
      'itensColecionados',
      'lancamentosEconomia',
      'sugestoes',
      'sugestoes',
    ]);
  });

  it.each(IDIOMAS)('em %s, o número do build no texto é o mesmo da home', (idioma, conteudo) => {
    const doBuild = numerosDoBuild(conteudo, idioma);
    for (const numero of vivosDoTexto(lerCasoDoBit(idioma))) expect(numero.texto).toBe(doBuild.get(numero.chave));
  });

  it.each(IDIOMAS)('em %s, fora dos números vivos e do diagrama o texto não repete o número do build', (idioma, conteudo) => {
    const corpo = lerCasoDoBit(idioma).replace(VIVO, '').replace(/<figure>[\s\S]*?<\/figure>/g, '');
    for (const texto of numerosDoBuild(conteudo, idioma).values()) expect(corpo).not.toContain(texto);
  });
});
