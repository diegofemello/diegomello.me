import { CASOS } from '../../conteudo/ids';
import { escolherNivel } from './qualidade';
import { lerSinais } from './sinais';

function carregar(): void {
  const raiz = document.documentElement;
  const hospedeiro = document.querySelector<HTMLElement>('[data-cena]');
  const id = CASOS.find((caso) => caso === hospedeiro?.dataset.cena);
  if (!hospedeiro || !id) return;
  const nivel = escolherNivel(lerSinais());
  if (nivel === 'estatico') {
    raiz.dataset.nivel = 'estatico';
    return;
  }
  raiz.dataset.nivel = 'medio';
  import('./casopalco')
    .then((modulo) => modulo.iniciarCaso(hospedeiro, id))
    .catch(() => {
      raiz.dataset.nivel = 'estatico';
    });
}

function aoOciar(): void {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(carregar, { timeout: 1500 });
  else window.setTimeout(carregar, 300);
}

if (document.readyState === 'complete') aoOciar();
else window.addEventListener('load', aoOciar, { once: true });
