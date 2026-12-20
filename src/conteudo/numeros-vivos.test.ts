import { describe, expect, it } from 'vitest';
import { LIMITE_DA_PERGUNTA_NA_TELA, MAX_CARACTERES_DA_PERGUNTA } from '../dados/api';
import { numeroCurto, textoDoNumero } from '../dados/formato';
import { conteudo as en } from './en';
import { conteudo as pt } from './pt';
import type { Conteudo } from './tipos';

const IDIOMAS: ReadonlyArray<readonly ['pt' | 'en', Conteudo]> = [
  ['pt', pt],
  ['en', en],
];

describe('números do build', () => {
  it.each(IDIOMAS)('em %s, todo número com chave sai do próprio numeroCurto', (idioma, conteudo) => {
    const vivos = [...conteudo.numeros.bit, ...conteudo.numeros.github].flatMap((item) =>
      'chave' in item ? [item] : [],
    );
    expect(vivos.map((item) => item.chave).sort()).toEqual([
      'comandos',
      'grupos',
      'itensColecionados',
      'lancamentosEconomia',
      'sugestoes',
    ]);
    for (const item of vivos) {
      expect(textoDoNumero(item, idioma)).toBe(numeroCurto(item.valor, idioma));
    }
  });

  it('o inglês mostra os 324 mil itens como 324K, igual ao número vivo', () => {
    const item = en.numeros.bit.find((candidato) => 'chave' in candidato && candidato.chave === 'itensColecionados');
    expect(item && textoDoNumero(item, 'en')).toBe('324K');
  });

  it.each(IDIOMAS)('em %s, o texto de pergunta inválida cita o limite da tela', (_idioma, conteudo) => {
    expect(conteudo.chat.invalida).toContain(String(LIMITE_DA_PERGUNTA_NA_TELA));
    expect(LIMITE_DA_PERGUNTA_NA_TELA).toBeLessThanOrEqual(MAX_CARACTERES_DA_PERGUNTA);
  });

  it.each(IDIOMAS)('em %s, o número de dias do gráfico sai dos dias contados, não de texto fixo', (idioma, conteudo) => {
    const item = conteudo.numeros.github.find((candidato) => 'diasDoGrafico' in candidato);
    expect(item && textoDoNumero(item, idioma, 337)).toBe('337');
    expect(JSON.stringify(conteudo.numeros.github)).not.toContain('"340"');
  });

  it.each(IDIOMAS)('em %s, a frase do gráfico traz os marcadores dos dados', (_idioma, conteudo) => {
    for (const marcador of ['{n}', '{data}', '{ultimo}']) expect(conteudo.numeros.resumoDoGrafico).toContain(marcador);
  });

  it('número sem chave segue como texto fixo', () => {
    expect(textoDoNumero({ valor: '+ de mil', rotulo: 'x' }, 'pt')).toBe('+ de mil');
  });
});
