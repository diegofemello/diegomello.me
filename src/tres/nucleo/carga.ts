import { escolherNivel } from './qualidade';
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

function lerSinais(): SinaisDoAparelho {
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

function carregar(): void {
  const nivel = escolherNivel(lerSinais());
  document.documentElement.dataset.nivel = nivel;
  if (nivel === 'estatico') {
    delete document.documentElement.dataset.painel;
    return;
  }
  import('./iniciar')
    .then((modulo) => modulo.iniciar(nivel))
    .catch(() => {
      document.documentElement.dataset.nivel = 'estatico';
      delete document.documentElement.dataset.painel;
    });
}

function aoOciar(): void {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(carregar, { timeout: 3000 });
  else window.setTimeout(carregar, 300);
}

if (document.readyState === 'complete') aoOciar();
else window.addEventListener('load', aoOciar, { once: true });
