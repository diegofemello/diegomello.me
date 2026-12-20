import { escolherNivel } from './qualidade';
import { recolherParaEstatico } from './recolher';
import { lerSinais } from './sinais';

function carregar(): void {
  const nivel = escolherNivel(lerSinais());
  const raiz = document.documentElement;
  if (nivel === 'estatico') {
    recolherParaEstatico(raiz);
    return;
  }
  raiz.dataset.nivel = nivel;
  import('./iniciar')
    .then((modulo) => modulo.iniciar(nivel))
    .catch(() => {
      recolherParaEstatico(raiz);
    });
}

function aoOciar(): void {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(carregar, { timeout: 3000 });
  else window.setTimeout(carregar, 300);
}

if (document.readyState === 'complete') aoOciar();
else window.addEventListener('load', aoOciar, { once: true });
