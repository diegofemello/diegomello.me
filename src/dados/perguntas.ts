import {
  MAX_CARACTERES_DO_TURNO,
  MAX_TURNOS,
  PRAZO_PERGUNTA_MS,
  type EntradaDaPergunta,
  type ResultadoDaPergunta,
  type TurnoDoHistorico,
} from './api';

/**
 * Histórico que segue ao servidor: os 4 últimos turnos, o primeiro sempre do visitante (turnos do site no começo
 * caem) e cada texto cortado no teto do papel (280 do visitante, 700 do site).
 */
export function prepararHistorico(turnos: readonly TurnoDoHistorico[]): TurnoDoHistorico[] {
  const ultimos = turnos.slice(-MAX_TURNOS);
  const primeiro = ultimos.findIndex((turno) => turno.papel === 'visitante');
  if (primeiro < 0) return [];
  return ultimos
    .slice(primeiro)
    .map((turno) => ({ papel: turno.papel, texto: turno.texto.slice(0, MAX_CARACTERES_DO_TURNO[turno.papel]) }));
}

function textoDaResposta(corpo: unknown): string | null {
  if (typeof corpo !== 'object' || corpo === null) return null;
  const campos = new Map(Object.entries(corpo));
  const texto = campos.get('resposta');
  return typeof texto === 'string' && texto.length > 0 ? texto : null;
}

/**
 * `POST /portfolio/perguntas`. 200 vira `resposta`; 429 vira `limite`; 400 vira `invalida`; 503, erro de rede,
 * prazo de 35 s (`PRAZO_PERGUNTA_MS`) e corpo sem `resposta` viram `indisponivel`. O texto da pergunta não vai a log nenhum.
 */
export async function perguntar(base: string, entrada: EntradaDaPergunta): Promise<ResultadoDaPergunta> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), PRAZO_PERGUNTA_MS);
  try {
    const resposta = await fetch(`${base}/portfolio/perguntas`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        pergunta: entrada.pergunta,
        idioma: entrada.idioma,
        historico: prepararHistorico(entrada.historico ?? []),
      }),
      signal: controle.signal,
    });
    if (resposta.status === 429) return { tipo: 'limite' };
    if (resposta.status === 400) return { tipo: 'invalida' };
    if (!resposta.ok) return { tipo: 'indisponivel' };
    const texto = textoDaResposta(await resposta.json());
    return texto === null ? { tipo: 'indisponivel' } : { tipo: 'resposta', texto };
  } catch {
    return { tipo: 'indisponivel' };
  } finally {
    clearTimeout(relogio);
  }
}
