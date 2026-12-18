import type { Idioma } from '../conteudo/ids';

const PREFIXO_EN = /^\/en(?=\/|$)/;

/**
 * Devolve o caminho da mesma página no outro idioma, preservando query e fragmento.
 * PT é o padrão e não leva prefixo; EN mora sob `/en`.
 */
export function rotaEquivalente(caminho: string, para: Idioma): string {
  const corte = caminho.search(/[?#]/);
  const rota = corte === -1 ? caminho : caminho.slice(0, corte);
  const sufixo = corte === -1 ? '' : caminho.slice(corte);
  const base = rota.replace(PREFIXO_EN, '');
  const semPrefixo = base === '' ? '/' : base;
  const final = para === 'pt' ? semPrefixo : semPrefixo === '/' ? '/en/' : `/en${semPrefixo}`;
  return final + sufixo;
}
