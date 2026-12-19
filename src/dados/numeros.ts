import { PRAZO_MS, type NumerosDoPortfolio } from './api';

const CHAVES = ['atualizadoEm', 'comandos', 'grupos', 'itensColecionados', 'lancamentosEconomia', 'sugestoes'];

function ehNumerosDoPortfolio(valor: unknown): valor is NumerosDoPortfolio {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return false;
  const chaves = Object.keys(valor).sort();
  if (chaves.length !== CHAVES.length || chaves.some((chave, i) => chave !== CHAVES[i])) return false;
  const campos = new Map(Object.entries(valor));
  return CHAVES.every((chave) => {
    const campo = campos.get(chave);
    return chave === 'atualizadoEm' ? typeof campo === 'string' : typeof campo === 'number' && Number.isFinite(campo);
  });
}

/**
 * `GET /portfolio/numeros`. Devolve `null` em qualquer falha (status fora de 2xx, rede, prazo de 4 s, sinal abortado
 * ou corpo com chave faltando/sobrando): quem chama segue com os valores do build, sem erro e sem nova tentativa.
 */
export async function buscarNumeros(base: string, sinal?: AbortSignal): Promise<NumerosDoPortfolio | null> {
  const controle = new AbortController();
  const aoAbortar = (): void => controle.abort();
  if (sinal?.aborted) return null;
  sinal?.addEventListener('abort', aoAbortar, { once: true });
  const relogio = setTimeout(aoAbortar, PRAZO_MS);
  try {
    const resposta = await fetch(`${base}/portfolio/numeros`, { signal: controle.signal });
    if (!resposta.ok) return null;
    const corpo: unknown = await resposta.json();
    return ehNumerosDoPortfolio(corpo) ? corpo : null;
  } catch {
    return null;
  } finally {
    clearTimeout(relogio);
    sinal?.removeEventListener('abort', aoAbortar);
  }
}
