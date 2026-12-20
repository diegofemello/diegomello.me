import type { Idioma } from '../conteudo/ids';

/** Um dia do gráfico de contribuições do GitHub: data `AAAA-MM-DD` (UTC) e total de contribuições. */
export interface DiaDeContribuicao {
  data: string;
  n: number;
}

/** JSON do perfil (`{ atualizadoEm, dias: [{ data, n }] }`), regravado pela Action do perfil às 09:17 UTC. */
export const URL_DAS_CONTRIBUICOES = 'https://raw.githubusercontent.com/diegofemello/diegofemello/master/profile/contribuicoes.json';

/** Dias guardados pelo gráfico: 53 semanas. O excedente mais antigo fica de fora. */
export const DIAS_NO_GRAFICO = 371;

/** Prazo (ms) da busca do JSON remoto no navegador; passou, vale a cópia do build. */
export const PRAZO_DA_BUSCA_MS = 2500;

const DIA_MS = 86_400_000;
const FORMATO_DA_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

const MESES: Record<Idioma, readonly string[]> = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const DIAS_DA_SEMANA: Record<Idioma, readonly string[]> = {
  pt: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
const NUMERO: Record<Idioma, Intl.NumberFormat> = {
  pt: new Intl.NumberFormat('pt-BR'),
  en: new Intl.NumberFormat('en-US'),
};

/** Milissegundos UTC do meio-dia da data `AAAA-MM-DD`; null se o texto não for uma data de calendário. */
function instanteDaData(data: string): number | null {
  const partes = FORMATO_DA_DATA.exec(data);
  if (!partes) return null;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]) - 1;
  const dia = Number(partes[3]);
  const instante = Date.UTC(ano, mes, dia, 12);
  const volta = new Date(instante);
  return volta.getUTCFullYear() === ano && volta.getUTCMonth() === mes && volta.getUTCDate() === dia ? instante : null;
}

const registro = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null;

/**
 * Lê o JSON do perfil e devolve os dias em ordem de data, só com `data` e `n`, no máximo os últimos
 * `DIAS_NO_GRAFICO`. Devolve null se faltar a lista, se ela vier vazia, se algum dia tiver data que não existe no
 * calendário ou `n` que não é inteiro ≥ 0, ou se os dias não forem consecutivos (o gráfico tem uma coluna por dia
 * e não inventa os que faltam).
 */
export function normalizarContribuicoes(json: unknown): DiaDeContribuicao[] | null {
  if (!registro(json) || !Array.isArray(json.dias) || json.dias.length === 0) return null;
  const lista: readonly unknown[] = json.dias;
  const lidos: { data: string; n: number; instante: number }[] = [];
  for (const item of lista) {
    if (!registro(item) || typeof item.data !== 'string' || typeof item.n !== 'number') return null;
    const instante = instanteDaData(item.data);
    if (instante === null || !Number.isInteger(item.n) || item.n < 0) return null;
    lidos.push({ data: item.data, n: item.n, instante });
  }
  lidos.sort((a, b) => a.instante - b.instante);
  for (let i = 1; i < lidos.length; i++) {
    if ((lidos[i]?.instante ?? 0) - (lidos[i - 1]?.instante ?? 0) !== DIA_MS) return null;
  }
  return lidos.slice(-DIAS_NO_GRAFICO).map(({ data, n }) => ({ data, n }));
}

/**
 * Rótulos do eixo de meses: um por início de mês (`indice` = posição do dia 1 em `dias`), mais o dia 0 quando
 * faltam 28 dias ou mais para o mês seguinte. O primeiro rótulo mostrado e os de janeiro levam o ano
 * (`jan 26`; em inglês, `Jan '26`).
 */
export function rotulosDeMes(dias: readonly DiaDeContribuicao[], idioma: Idioma = 'pt'): { indice: number; rotulo: string }[] {
  const inicios: { indice: number; data: Date }[] = [];
  dias.forEach((dia, indice) => {
    const instante = instanteDaData(dia.data);
    if (instante === null) return;
    const data = new Date(instante);
    if (indice === 0 || data.getUTCDate() === 1) inicios.push({ indice, data });
  });
  const proximo = inicios[1];
  if (proximo && proximo.indice < 28) inicios.shift();
  return inicios.map(({ indice, data }, j) => {
    const mes = data.getUTCMonth();
    const nome = MESES[idioma][mes] ?? '';
    if (j > 0 && mes !== 0) return { indice, rotulo: nome };
    const ano = String(data.getUTCFullYear()).slice(2);
    return { indice, rotulo: idioma === 'en' ? `${nome} '${ano}` : `${nome} ${ano}` };
  });
}

/** O dia de maior `n`; no empate, o de data mais antiga. Lança com a lista vazia. */
export function recorde(dias: readonly DiaDeContribuicao[]): DiaDeContribuicao {
  let melhor = dias[0];
  if (!melhor) throw new Error('recorde: a lista de dias está vazia.');
  for (const dia of dias) {
    if (dia.n > melhor.n || (dia.n === melhor.n && dia.data < melhor.data)) melhor = dia;
  }
  return melhor;
}

/** A data de um dia como no rótulo do gráfico: `dom 29/11`; em inglês, `Sun, Nov 29`. */
export function dataDoDia(dia: DiaDeContribuicao, idioma: Idioma): string {
  const data = new Date(instanteDaData(dia.data) ?? 0);
  const semana = DIAS_DA_SEMANA[idioma][data.getUTCDay()] ?? '';
  const dd = data.getUTCDate();
  const mes = data.getUTCMonth();
  if (idioma === 'en') return `${semana}, ${MESES.en[mes] ?? ''} ${dd}`;
  const dois = (v: number) => String(v).padStart(2, '0');
  return `${semana} ${dois(dd)}/${dois(mes + 1)}`;
}

/** O valor (`59`) e o resto do rótulo de um dia (`contribuições · dom 29/11`; em inglês, `contributions · Sun, Nov 29`). */
export function partesDoDia(dia: DiaDeContribuicao, idioma: Idioma): { valor: string; texto: string } {
  const valor = NUMERO[idioma].format(dia.n);
  const palavra =
    idioma === 'en' ? (dia.n === 1 ? 'contribution' : 'contributions') : dia.n === 1 ? 'contribuição' : 'contribuições';
  return { valor, texto: `${palavra} · ${dataDoDia(dia, idioma)}` };
}

/** Quantos dias do gráfico têm ao menos uma contribuição: a mesma lista e a mesma janela das colunas. */
export function diasComContribuicao(dias: readonly DiaDeContribuicao[]): number {
  let total = 0;
  for (const dia of dias) if (dia.n > 0) total++;
  return total;
}

/** Folga (dias) entre a última data do JSON e a data UTC do navegador para a marca dizer "hoje". */
export const DIAS_DE_FOLGA_DO_HOJE = 2;

/** `hoje` (`today`) só se o último dia estiver a até `DIAS_DE_FOLGA_DO_HOJE` dias da data UTC de `agora`; senão, a data dele. */
export function rotuloDoUltimoDia(ultimo: DiaDeContribuicao, idioma: Idioma, agora: Date): string {
  const instante = instanteDaData(ultimo.data);
  const hoje = Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate(), 12);
  if (instante !== null && Math.abs(hoje - instante) <= DIAS_DE_FOLGA_DO_HOJE * DIA_MS) return idioma === 'en' ? 'today' : 'hoje';
  return dataDoDia(ultimo, idioma);
}

/**
 * Preenche o modelo de texto do gráfico com os dados dele. `{n}` = contribuições do recorde, `{data}` = data do
 * recorde, `{ultimo}` = data do último dia, `{dias}` = dias com contribuição.
 */
export function resumoDoGrafico(dias: readonly DiaDeContribuicao[], idioma: Idioma, modelo: string): string {
  const ultimo = dias[dias.length - 1];
  if (!ultimo) return modelo;
  const pico = recorde(dias);
  const valores: Record<string, string> = {
    n: NUMERO[idioma].format(pico.n),
    data: dataDoDia(pico, idioma),
    ultimo: dataDoDia(ultimo, idioma),
    dias: NUMERO[idioma].format(diasComContribuicao(dias)),
  };
  return modelo.replace(/\{(\w+)\}/g, (marca, chave: string) => valores[chave] ?? marca);
}

/** Rótulo de um dia, como na dica do gráfico: `59 contribuições · dom 29/11` ou `59 contributions · Sun, Nov 29`. */
export function rotuloDoDia(dia: DiaDeContribuicao, idioma: Idioma): string {
  const { valor, texto } = partesDoDia(dia, idioma);
  return `${valor} ${texto}`;
}

/** Busca do JSON remoto: o `fetch` do navegador serve; nos testes, um dublê. */
export type Buscar = (url: string, opcoes: { signal: AbortSignal }) => Promise<Pick<Response, 'ok' | 'json'>>;

async function buscarRemoto(buscar: Buscar, limiteMs: number): Promise<DiaDeContribuicao[] | null> {
  const controle = new AbortController();
  const prazo = setTimeout(() => controle.abort(), limiteMs);
  try {
    const resposta = await buscar(URL_DAS_CONTRIBUICOES, { signal: controle.signal });
    return resposta.ok ? normalizarContribuicoes(await resposta.json()) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(prazo);
  }
}

/**
 * Dias do gráfico: os do JSON remoto se ele chegar no prazo, com HTTP ok e no formato; senão, os da cópia do build,
 * lida só nessa hora por `lerCopia`, sem escrever no console (a cópia é o caminho previsto, não um erro). Null só se
 * a cópia também falhar ou for inválida.
 */
export async function carregarContribuicoes(
  buscar: Buscar,
  lerCopia: () => Promise<unknown>,
  limiteMs = PRAZO_DA_BUSCA_MS,
): Promise<{ dias: DiaDeContribuicao[]; origem: 'remoto' | 'copia' } | null> {
  const remoto = await buscarRemoto(buscar, limiteMs);
  if (remoto) return { dias: remoto, origem: 'remoto' };
  let copia: unknown = null;
  try {
    copia = await lerCopia();
  } catch {
    return null;
  }
  const reserva = normalizarContribuicoes(copia);
  return reserva ? { dias: reserva, origem: 'copia' } : null;
}
