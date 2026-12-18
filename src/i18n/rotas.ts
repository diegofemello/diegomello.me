import type { Idioma } from '../conteudo/ids';

const PREFIXO_EN = /^\/en(?=\/|$)/;

/**
 * Devolve o caminho da mesma página no outro idioma.
 * PT é o padrão e não leva prefixo; EN mora sob `/en`.
 */
export function rotaEquivalente(caminho: string, para: Idioma): string {
  const base = caminho.replace(PREFIXO_EN, '');
  const semPrefixo = base === '' ? '/' : base;
  if (para === 'pt') return semPrefixo;
  return semPrefixo === '/' ? '/en/' : `/en${semPrefixo}`;
}
