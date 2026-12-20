import { FIRJAN, type Vetor } from '../particulas/formas';
import { ancoras, capituloDeNebulosa } from '../particulas/visao';

const linhaDaCelula = (t: number, celular: boolean) => {
  const colunas = celular ? FIRJAN.colunasNoCelular : FIRJAN.colunas;
  const espaco = celular ? FIRJAN.espacoNoCelular : FIRJAN.espaco;
  const linhas = Math.ceil(FIRJAN.celulas / colunas);
  return ((linhas - 1) / 2 - Math.floor(t / colunas)) * espaco;
};
const ladoEsquerdo = (celular: boolean) =>
  celular ? -(FIRJAN.colunasNoCelular / 2) * FIRJAN.espacoNoCelular : -(FIRJAN.colunas / 2) * FIRJAN.espaco - 1.35;
const primeiraLinhaCheia = (primeiraCelula: number, celular: boolean) =>
  Math.ceil(primeiraCelula / (celular ? FIRJAN.colunasNoCelular : FIRJAN.colunas)) *
  (celular ? FIRJAN.colunasNoCelular : FIRJAN.colunas);
const nivel =
  (primeiraCelula: number) =>
  (celular: boolean): Vetor => [
    ladoEsquerdo(celular),
    linhaDaCelula(primeiraLinhaCheia(primeiraCelula, celular), celular) + (celular ? 0.5 : FIRJAN.espaco / 2),
    0,
  ];

/**
 * Firjan: a nebulosa vira a grade de 137 componentes; a câmera sobe por ela. Rótulos com os níveis do atomic
 * design, sem contagem (as faixas de cor da grade os separam).
 */
export const capitulo = capituloDeNebulosa(
  'firjan',
  (f, visao) => {
    visao.posicao.set(0, -2.4 + 3.8 * f, 12.4);
    visao.alvo.set(0, 0, 0);
  },
  (f, visao) => {
    visao.posicao.set(0, -1.6 + 3.2 * f, 13.4);
    visao.alvo.set(0, 0, 0);
  },
  ancoras('firjan', [
    { ponto: nivel(0), titulo: { pt: 'átomos', en: 'atoms' }, cor: '#7ea6ff' },
    { ponto: nivel(40), titulo: { pt: 'moléculas', en: 'molecules' }, cor: '#b592ff' },
    { ponto: nivel(95), titulo: { pt: 'organismos', en: 'organisms' }, cor: '#ffd27a' },
  ]),
);
