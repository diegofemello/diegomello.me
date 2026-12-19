import { capituloDeNebulosa } from '../particulas/visao';

/**
 * Harness: a nebulosa vira a parede de hooks; a câmera desliza de lado. No desktop a parede fica à direita do
 * texto; no celular o fluxo desce.
 */
export const capitulo = capituloDeNebulosa(
  'harness',
  (f, visao) => {
    visao.posicao.set(-6.6 + 3.4 * f, 2.2, 9.8);
    visao.alvo.set(0, 0, 0);
    visao.deslocamento = [0.22, 0];
  },
  (f, visao) => {
    visao.posicao.set(3.2 - 2 * f, 1.4, 11.5);
    visao.alvo.set(0, 0.2, 0);
  },
);
