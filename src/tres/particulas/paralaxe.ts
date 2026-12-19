import * as THREE from 'three';

/**
 * Parallax do mouse, comum a tudo que gira com a nebulosa em qualquer estágio (como a `raiz` do protótipo):
 * rotação (y do ponteiro × 0,14 em x; x do ponteiro × 0,24 em y). Toque não move.
 */
export const rotacaoDaParalaxe = new THREE.Euler();
export const matrizDaParalaxe = new THREE.Matrix4();

const alvo = { x: 0, y: 0 };
const atual = { x: 0, y: 0 };
let ligacoes = 0;

function aoMover(evento: PointerEvent): void {
  if (evento.pointerType !== 'mouse') return;
  alvo.x = evento.clientX / window.innerWidth - 0.5;
  alvo.y = evento.clientY / window.innerHeight - 0.5;
}

/** Passa a ouvir o mouse; devolve a função que desliga (a última desligada remove o ouvinte). */
export function ligarParalaxe(): () => void {
  if (ligacoes++ === 0) window.addEventListener('pointermove', aoMover, { passive: true });
  let ligada = true;
  return () => {
    if (!ligada) return;
    ligada = false;
    if (--ligacoes === 0) window.removeEventListener('pointermove', aoMover);
  };
}

/** Uma vez por quadro (pela camada): aproxima a rotação do ponteiro, independente da taxa de quadros. */
export function atualizarParalaxe(dt: number): void {
  const seguir = 1 - Math.exp(-dt * 2.4);
  atual.x += (alvo.x - atual.x) * seguir;
  atual.y += (alvo.y - atual.y) * seguir;
  rotacaoDaParalaxe.set(atual.y * 0.14, atual.x * 0.24, 0);
  matrizDaParalaxe.makeRotationFromEuler(rotacaoDaParalaxe);
}
