import * as THREE from 'three';
import type { CapituloId } from '../../conteudo/ids';
import type { Capitulo, CenaDoCapitulo, ContextoDoQuadro, Palco, VisaoDaCamera } from '../nucleo/tipos';
import type { Vetor } from './formas';
import { caixasDeLeitura } from './mascara';
import { matrizDaParalaxe } from './paralaxe';
import { criarAncora, criarCamadaDeRotulos, criarRotulo, foraDaDivisoria, posicionar, projetar, retangulosDoTexto, type Rotulo } from './rotulos';

/**
 * Preenche posição e alvo da câmera pela fração lida do capítulo (0 a 1). Deslocamento e zoom vêm da tabela
 * única do núcleo (`ENQUADRAMENTO_DESKTOP`).
 */
export type Enquadramento = (fracao: number, visao: VisaoDaCamera) => void;

/** Rótulo de âncora de um capítulo: ponto no espaço da nebulosa (gira com o parallax), em PT e EN. */
export interface Ancora {
  ponto(celular: boolean): Vetor;
  titulo: { pt: string; en: string };
  subtitulo?: { pt: string; en: string };
  cor: string;
}

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Âncoras HTML (`aria-hidden`) de um capítulo: aparecem com o peso dele (degrau de 0,55 a 0,95) e somem perto
 * do texto, de itens de lista e da beira da janela.
 */
export function ancoras(id: CapituloId, itens: readonly Ancora[]): (palco: Palco) => Extra {
  return (palco) => {
    const ingles = document.documentElement.lang.startsWith('en');
    const camada = criarCamadaDeRotulos();
    const rotulos: Rotulo[] = itens.map((item) => {
      const titulo = ingles ? item.titulo.en : item.titulo.pt;
      if (!item.subtitulo) return criarRotulo(camada, titulo, 'marco', [0, 0], item.cor);
      return criarAncora(camada, titulo, ingles ? item.subtitulo.en : item.subtitulo.pt, item.cor, [0, 0]);
    });
    const secao = document.getElementById(id);
    const tela = { x: 0, y: 0, ok: false };
    let peso = 0;
    return {
      atualizar(pesoAtual) {
        peso = pesoAtual;
      },
      aposCamera(palcoAtual) {
        const opacidade = suave(0.55, 0.95, peso);
        if (opacidade <= 0 && rotulos.every((rotulo) => rotulo.opacidade === '0')) return;
        const texto = opacidade > 0 ? [...retangulosDoTexto(secao), ...caixasDeLeitura()] : [];
        const divisoria = opacidade > 0 && !palco.celular && secao ? secao.getBoundingClientRect().bottom : -Infinity;
        rotulos.forEach((rotulo, i) => {
          projetar(itens[i]?.ponto(palco.celular) ?? [0, 0, 0], palcoAtual.camera, tela, matrizDaParalaxe);
          posicionar(rotulo, tela.x, foraDaDivisoria(tela.y, rotulo.altura, divisoria), tela.ok ? opacidade : 0, texto);
        });
      },
      descartar() {
        camada.remove();
      },
    };
  };
}

/** Parte viva opcional de um capítulo de nebulosa (rótulos, por exemplo), montada junto com a câmera. */
export interface Extra {
  atualizar?(peso: number, tempo: number): void;
  aposCamera?(palco: Palco, quadro: ContextoDoQuadro): void;
  descartar(): void;
}

/**
 * Capítulo cuja forma vive na nebulosa (camada global): ele só leva a câmera, desktop ou celular, e o `extra`.
 * Partículas, nunca sólido.
 */
export function capituloDeNebulosa(
  id: CapituloId,
  desktop: Enquadramento,
  celular: Enquadramento,
  extra?: (palco: Palco) => Extra,
): Capitulo {
  return {
    id,
    async montar(palco: Palco): Promise<CenaDoCapitulo> {
      const noDesktop: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };
      const noCelular: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };
      const vivo = extra?.(palco);
      const cena: CenaDoCapitulo = {
        solida: false,
        camera(fracao) {
          if (palco.celular) {
            celular(fracao, noCelular);
            return noCelular;
          }
          desktop(fracao, noDesktop);
          return noDesktop;
        },
        atualizar(peso, tempo) {
          vivo?.atualizar?.(peso, tempo);
        },
        descartar() {
          vivo?.descartar();
        },
      };
      if (vivo?.aposCamera) cena.aposCamera = vivo.aposCamera.bind(vivo);
      return cena;
    },
  };
}
