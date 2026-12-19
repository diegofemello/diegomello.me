import * as THREE from 'three';
import type { Capitulo, CenaDoCapitulo, Palco } from '../nucleo/tipos';

/**
 * Capítulo de TESTE do núcleo 3D (T6): um icosaedro em arame atrás do conteúdo, só para provar palco,
 * rolagem, câmera e bloom. Não é item do portão; a T7 o substitui pelo capítulo real da abertura.
 */
export const capituloDeTeste: Capitulo = {
  id: 'abertura',
  async montar(palco: Palco): Promise<CenaDoCapitulo> {
    const grupo = new THREE.Group();
    const geometria = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.2, 1));
    const material = new THREE.LineBasicMaterial({ color: 0x7ea6ff, transparent: true, opacity: 0, depthWrite: false });
    const arame = new THREE.LineSegments(geometria, material);
    const nucleoGeo = new THREE.IcosahedronGeometry(1.1, 0);
    const nucleoMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false });
    const nucleo = new THREE.Mesh(nucleoGeo, nucleoMat);
    grupo.add(arame, nucleo);
    grupo.visible = false;
    palco.cena.add(grupo);

    return {
      solida: false,
      camera(fracao) {
        return {
          posicao: new THREE.Vector3(0, 0.4 * fracao, 11 + 2 * fracao),
          alvo: new THREE.Vector3(0, 0, 0),
        };
      },
      atualizar(peso, tempo) {
        grupo.visible = peso > 0.001;
        const forca = palco.celular ? 0.5 : 1;
        material.opacity = 0.2 * peso * forca;
        nucleoMat.opacity = 0.1 * peso * forca;
        grupo.rotation.y = tempo * 0.12;
        grupo.rotation.x = tempo * 0.05;
      },
      descartar() {
        palco.cena.remove(grupo);
        geometria.dispose();
        material.dispose();
        nucleoGeo.dispose();
        nucleoMat.dispose();
      },
    };
  },
};
