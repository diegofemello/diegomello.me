import * as THREE from 'three';
import type { CapituloId } from '../../conteudo/ids';
import type { Capitulo, CenaDoCapitulo, ContextoDoQuadro, Palco, VisaoDaCamera } from '../nucleo/tipos';

/**
 * Preenche a visão pela fração lida do capítulo (0 a 1). No desktop pode definir `deslocamento` e `zoom`
 * (o texto fica à esquerda); no celular o enquadramento acima do painel é do núcleo.
 */
export type Enquadramento = (fracao: number, visao: VisaoDaCamera) => void;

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
