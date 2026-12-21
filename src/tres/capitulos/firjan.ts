import { FIRJAN, gradeFirjan, type Vetor } from '../particulas/formas';
import { ancoras, capituloDeNebulosa } from '../particulas/visao';

/** Altura do rótulo acima do centro da primeira linha da faixa: no meio do respiro entre as faixas. */
const ACIMA_DA_FAIXA = FIRJAN.espaco / 2 + 0.36;

const grade = gradeFirjan();
const rotuloDaFaixa = (primeiraCelula: number) => (): Vetor => {
  const [x, y] = grade[primeiraCelula] ?? [0, 0];
  return [x - FIRJAN.espaco * 0.38, y + ACIMA_DA_FAIXA, 0];
};

/**
 * Firjan: a nebulosa vira a grade de 137 componentes; a câmera sobe por ela. Rótulos com os níveis do atomic
 * design, sem contagem (as faixas da grade os separam).
 */
export const capitulo = capituloDeNebulosa(
  'firjan',
  (f, visao) => {
    visao.posicao.set(0, -2 + 3.2 * f, 12.4);
    visao.alvo.set(0, 0, 0);
  },
  (f, visao) => {
    visao.posicao.set(0, -1.4 + 2.8 * f, 12.6);
    visao.alvo.set(0, 0, 0);
  },
  ancoras('firjan', [
    { ponto: rotuloDaFaixa(0), titulo: { pt: 'átomos', en: 'atoms' }, cor: '#7ea6ff' },
    { ponto: rotuloDaFaixa(FIRJAN.moleculas), titulo: { pt: 'moléculas', en: 'molecules' }, cor: '#b592ff' },
    { ponto: rotuloDaFaixa(FIRJAN.organismos), titulo: { pt: 'organismos', en: 'organisms' }, cor: '#ffd27a' },
  ]),
);
