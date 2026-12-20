import type { SinaisDoAparelho } from './tipos';

function temWebgl(): boolean {
  try {
    const sonda = document.createElement('canvas');
    const contexto = sonda.getContext('webgl2');
    if (contexto === null) return false;
    contexto.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function memoriaDoAparelho(): number | null {
  return 'deviceMemory' in navigator && typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null;
}

function economizaDados(): boolean {
  if (!('connection' in navigator)) return false;
  const conexao = navigator.connection;
  return typeof conexao === 'object' && conexao !== null && 'saveData' in conexao && conexao.saveData === true;
}

/** Lê os sinais do aparelho que decidem o nível do 3D. Com movimento reduzido ou economia de dados nem sonda o WebGL. */
export function lerSinais(): SinaisDoAparelho {
  const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const economizarDados = economizaDados();
  return {
    webgl: reduzirMovimento || economizarDados ? false : temWebgl(),
    reduzirMovimento,
    economizarDados,
    memoriaGb: memoriaDoAparelho(),
    nucleos: navigator.hardwareConcurrency || null,
    larguraCss: window.innerWidth,
  };
}
