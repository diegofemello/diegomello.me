import { anosDaTrajetoria, eixoDaTrajetoria, type Vetor } from '../particulas/formas';
import { ancoras, capituloDeNebulosa } from '../particulas/visao';

/**
 * Trajetória: a nebulosa vira a espiral do primeiro ano até hoje; a câmera percorre o eixo e os anos aparecem
 * nele (dourados a partir de 2021). No desktop a espiral corre no terço de baixo.
 */
export const capitulo = capituloDeNebulosa(
  'trajetoria',
  (f, visao) => {
    visao.posicao.set(-6.8 + 13.6 * f, 1.5, 8.6);
    visao.alvo.set(-6.8 + 13.6 * f, 0, 0);
  },
  (f, visao) => {
    visao.posicao.set(-7.6 + 15.2 * f, 1, 7.2);
    visao.alvo.set(-7.6 + 15.2 * f, 0, 0);
  },
  ancoras(
    'trajetoria',
    anosDaTrajetoria().map(({ ano, t }) => ({
      ponto: (celular: boolean): Vetor => [eixoDaTrajetoria(t)[0] - 0.2, celular ? 0.75 : -0.87, 0],
      titulo: { pt: String(ano), en: String(ano) },
      cor: ano >= 2021 ? '#ffd27a' : '#9aa3bb',
    })),
  ),
);
