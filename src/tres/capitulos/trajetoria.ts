import type { Palco } from '../nucleo/tipos';
import { anosDaTrajetoria, eixoDaTrajetoria, type Vetor } from '../particulas/formas';
import { caixasDeLeitura } from '../particulas/mascara';
import { criarCamadaDeRotulos, criarRotulo, posicionar, projetar, retangulosDoTexto } from '../particulas/rotulos';
import { capituloDeNebulosa, type Extra } from '../particulas/visao';

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function anos(palco: Palco): Extra {
  const camada = criarCamadaDeRotulos();
  const marcos = anosDaTrajetoria().map(({ ano, t }) => ({
    t,
    rotulo: criarRotulo(camada, String(ano), 'marco', [0, 0], ano >= 2021 ? '#ffd27a' : '#9aa3bb'),
  }));
  const secao = document.getElementById('trajetoria');
  const tela = { x: 0, y: 0, ok: false };
  let peso = 0;
  return {
    atualizar(pesoAtual) {
      peso = pesoAtual;
    },
    aposCamera(palcoAtual) {
      const opacidade = suave(0.55, 0.95, peso);
      if (opacidade <= 0 && marcos.every(({ rotulo }) => rotulo.opacidade === '0')) return;
      const texto = opacidade > 0 ? [...retangulosDoTexto(secao), ...caixasDeLeitura()] : [];
      for (const { t, rotulo } of marcos) {
        const base = eixoDaTrajetoria(t);
        const ponto: Vetor = [base[0] - 0.2, palco.celular ? 0.75 : 1, 0];
        projetar(ponto, palcoAtual.camera, tela);
        posicionar(rotulo, tela.x, tela.y, tela.ok ? opacidade : 0, texto);
      }
    },
    descartar() {
      camada.remove();
    },
  };
}

/**
 * Trajetória: a nebulosa vira a espiral do primeiro ano até hoje; a câmera percorre o eixo e os anos aparecem
 * nele. No desktop a espiral corre no terço de baixo, por onde o texto já passou durante a leitura.
 */
export const capitulo = capituloDeNebulosa(
  'trajetoria',
  (f, visao) => {
    visao.posicao.set(-6.8 + 13.6 * f, 1.5, 8.6);
    visao.alvo.set(-6.8 + 13.6 * f, 0, 0);
    visao.deslocamento = [0, -0.31];
  },
  (f, visao) => {
    visao.posicao.set(-7.6 + 15.2 * f, 1, 7.2);
    visao.alvo.set(-7.6 + 15.2 * f, 0, 0);
  },
  anos,
);
