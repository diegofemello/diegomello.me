import * as THREE from 'three';
import { ARQ, blocoNoEspaco } from '../../dados/arquitetura-bit';
import type { CapituloId } from '../../conteudo/ids';
import { eixoDaTrajetoria } from '../particulas/formas';
import type { VisaoMedia } from './enquadramento';
import type { Nivel } from './tipos';

/** Duração do voo da câmera até a estrela do capítulo, em ms; ao fim dele a página navega. */
export const DURACAO_DO_VOO_MS = 600;

/** Quanto da distância à estrela sobra no fim do voo (a câmera entra nela, sem atravessá-la). */
const DISTANCIA_FINAL = 0.14;

export interface EventoDeClique {
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
  botao: number;
}

/**
 * Só o clique simples (botão principal, sem Ctrl, Cmd nem Shift), com movimento permitido e o 3D ligado, faz o
 * voo. Qualquer outro caso é o link normal do navegador: aba nova, janela nova, movimento reduzido, nível estático.
 */
export function deveVoar(nivel: Nivel, reduzirMovimento: boolean, evento: EventoDeClique): boolean {
  if (nivel === 'estatico' || reduzirMovimento) return false;
  if (evento.ctrl || evento.meta || evento.shift) return false;
  return evento.botao === 0;
}

/** Fração do voo (0 a 1, suave nas duas pontas) depois de `decorridoMs`. */
export function progressoDoVoo(decorridoMs: number): number {
  const t = Math.min(Math.max(decorridoMs / DURACAO_DO_VOO_MS, 0), 1);
  return t * t * (3 - 2 * t);
}

const api = ARQ.find((bloco) => bloco.id === 'api');
const blocoDaApi = api ? blocoNoEspaco(api) : null;
const [xDaApi = 0, , zDaApi = 0] = blocoDaApi?.centro ?? [];
const [xDoHoje = 0, yDoHoje = 0, zDoHoje = 0] = eixoDaTrajetoria(1);

/**
 * A estrela de cada capítulo, no espaço da cena: o ponto para onde "ver tudo" leva a câmera. Bit: o centro da API,
 * o bloco mais alto do diagrama e o coração da arquitetura; harness: a parede de hooks, na origem; firjan: o centro
 * da grade de componentes; trajetória: o fim do eixo, o "hoje" da espiral.
 */
export const ESTRELAS: Readonly<Partial<Record<CapituloId, THREE.Vector3>>> = {
  bit: new THREE.Vector3(xDaApi, (blocoDaApi?.altura ?? 0) / 2, zDaApi),
  harness: new THREE.Vector3(0, 0.2, 0),
  firjan: new THREE.Vector3(0, 0, 0),
  trajetoria: new THREE.Vector3(xDoHoje, yDoHoje, zDoHoje),
};

/**
 * Leva a visão já calculada do quadro até a estrela: o alvo vai para ela, a câmera cai na direção dela e o
 * deslocamento lateral do enquadramento some (a estrela termina no centro da tela). `progresso` vem de `progressoDoVoo`.
 */
export function aplicarVoo(visao: VisaoMedia, estrela: THREE.Vector3, progresso: number): void {
  visao.alvo.lerp(estrela, progresso);
  visao.posicao.sub(estrela).multiplyScalar(1 - progresso * (1 - DISTANCIA_FINAL)).add(estrela);
  visao.deslocamento[0] *= 1 - progresso;
  visao.deslocamento[1] *= 1 - progresso;
}
