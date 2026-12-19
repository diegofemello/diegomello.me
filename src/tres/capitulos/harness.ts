import { ancoras, capituloDeNebulosa } from '../particulas/visao';

/**
 * Harness: a nebulosa vira a parede de hooks; a câmera desliza de lado (no celular, o fluxo desce). Rótulos do
 * protótipo: o agente tenta, o hook trava, sai pronto com prova.
 */
export const capitulo = capituloDeNebulosa(
  'harness',
  (f, visao) => {
    visao.posicao.set(-6.6 + 3.4 * f, 2.2, 9.8);
    visao.alvo.set(0, 0, 0);
  },
  (f, visao) => {
    visao.posicao.set(3.2 - 2 * f, 1.4, 11.5);
    visao.alvo.set(0, 0.2, 0);
  },
  ancoras('harness', [
    {
      ponto: (celular) => (celular ? [-2.6, 3.6, 0] : [-2.6, 2.2, 0]),
      titulo: { pt: 'agente', en: 'agent' },
      subtitulo: { pt: 'tenta tudo', en: 'tries everything' },
      cor: '#b592ff',
    },
    {
      ponto: (celular) => (celular ? [1.1, 0.35, 0] : [0.2, 3, 0]),
      titulo: { pt: 'hooks', en: 'hooks' },
      subtitulo: { pt: 'a trava', en: 'the lock' },
      cor: '#ff7a5c',
    },
    {
      ponto: (celular) => (celular ? [-2.6, -4.2, 0] : [2.2, 2.2, 0]),
      titulo: { pt: 'pronto', en: 'done' },
      subtitulo: { pt: 'com prova', en: 'with proof' },
      cor: '#5ee0c1',
    },
  ]),
);
