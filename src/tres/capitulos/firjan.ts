import { capituloDeNebulosa } from '../particulas/visao';

/** Firjan: a nebulosa vira a grade de 137 componentes; a câmera sobe por ela. No desktop, à direita do texto. */
export const capitulo = capituloDeNebulosa(
  'firjan',
  (f, visao) => {
    visao.posicao.set(0, -2.4 + 3.8 * f, 12.4);
    visao.alvo.set(0, 0, 0);
    visao.deslocamento = [0.235, 0];
    visao.zoom = 0.88;
  },
  (f, visao) => {
    visao.posicao.set(0, -1.6 + 3.2 * f, 13.4);
    visao.alvo.set(0, 0, 0);
  },
);
