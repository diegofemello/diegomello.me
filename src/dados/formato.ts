import type { IdiomaDaApi } from './api';
import type { Numero } from '../conteudo/tipos';

/**
 * Texto do número no build: o valor vivo passa por `numeroCurto` (igual ao que o navegador mostra depois); o fixo
 * segue como escrito; o do gráfico sai de `diasDoGrafico` (contados na mesma lista das colunas).
 */
export function textoDoNumero(item: Numero, idioma: IdiomaDaApi, diasDoGrafico = 0): string {
  if ('diasDoGrafico' in item) return numeroCurto(diasDoGrafico, idioma);
  return typeof item.valor === 'number' ? numeroCurto(item.valor, idioma) : item.valor;
}

function agrupar(n: number, separador: string): string {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, separador);
}

/**
 * Forma curta de um contador, sempre arredondada para BAIXO (nunca promete mais do que existe):
 * pt `1 milhão`, `320 mil`, `4.288`; en `1 million`, `320K`, `4,288`.
 */
export function numeroCurto(n: number, idioma: IdiomaDaApi): string {
  const inteiro = Math.floor(n);
  if (inteiro >= 1_000_000) {
    const milhoes = Math.floor(inteiro / 1_000_000);
    if (idioma === 'en') return `${milhoes} million`;
    return milhoes === 1 ? '1 milhão' : `${milhoes} milhões`;
  }
  if (inteiro >= 10_000) {
    const milhares = Math.floor(inteiro / 1_000);
    return idioma === 'en' ? `${milhares}K` : `${milhares} mil`;
  }
  return agrupar(inteiro, idioma === 'en' ? ',' : '.');
}
