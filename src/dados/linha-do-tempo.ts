import type { Idioma } from '../conteudo/ids';

/** As três faixas da linha do tempo, na ordem em que aparecem. */
export const FAIXAS = ['trabalho', 'formacao', 'projetos'] as const;
export type Faixa = (typeof FAIXAS)[number];

type NumeroDoMes = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12';
const NUMEROS_DO_MES: readonly NumeroDoMes[] = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

/** Mês no formato `AAAA-MM`. */
export type Mes = `${number}-${NumeroDoMes}`;
/** Mês de fim, ou `'hoje'` para o que continua: resolve para o mês da data do build (`resolverFim`). */
export type Fim = Mes | 'hoje';

/**
 * Um período da trajetória. `nome` é o texto curto da barra; `rotulo` e `detalhe` vão na lista (visível na página
 * `/trajetoria`, só para leitor de tela no capítulo). `precisao: 'ano'` = a fonte só dá o ano: a tela mostra só o ano,
 * e os meses de `inicio` e `fim` são aproximados, escolhidos para não contradizer a ordem conhecida (a pós terminou
 * antes da Firjan; o MBA veio depois).
 */
export interface ItemDaLinhaDoTempo {
  id: string;
  faixa: Faixa;
  nome: Record<Idioma, string>;
  rotulo: Record<Idioma, string>;
  detalhe: Record<Idioma, string>;
  inicio: Mes;
  fim: Fim;
  precisao: 'mes' | 'ano';
}

/** Fonte: currículo, LinkedIn e o estudo de caso da trajetória. A Firjan é uma barra só, sem o ano da promoção. */
export const ITENS: readonly ItemDaLinhaDoTempo[] = [
  {
    id: 'randstad',
    faixa: 'trabalho',
    nome: { pt: 'Randstad', en: 'Randstad' },
    rotulo: { pt: 'Randstad Brasil · técnico de infraestrutura', en: 'Randstad Brasil · infrastructure technician' },
    detalhe: {
      pt: 'Suporte remoto e de nível 2, com sistemas aeroportuários',
      en: 'Remote and tier-2 support for airport systems',
    },
    inicio: '2015-11',
    fim: '2021-06',
    precisao: 'mes',
  },
  {
    id: 'firjan',
    faixa: 'trabalho',
    nome: { pt: 'Firjan', en: 'Firjan' },
    rotulo: { pt: 'Firjan · de analista desenvolvedor a Tech Lead', en: 'Firjan · from developer analyst to Tech Lead' },
    detalhe: {
      pt: 'Núcleo de desenvolvimento avançado: arquitetura, code review, microsserviços em Node e .NET e o design system',
      en: 'Advanced development unit: architecture, code review, Node and .NET microservices and the design system',
    },
    inicio: '2021-07',
    fim: 'hoje',
    precisao: 'mes',
  },
  {
    id: 'ads',
    faixa: 'formacao',
    nome: { pt: 'Graduação', en: 'Degree' },
    rotulo: { pt: 'Análise e Desenvolvimento de Sistemas · Estácio', en: 'Systems Analysis and Development · Estácio' },
    detalhe: { pt: 'Graduação, junto com os primeiros anos na Randstad', en: 'Degree, alongside the first years at Randstad' },
    inicio: '2015-01',
    fim: '2018-12',
    precisao: 'ano',
  },
  {
    id: 'pos-cloud',
    faixa: 'formacao',
    nome: { pt: 'Pós', en: 'Cloud' },
    rotulo: {
      pt: 'Pós em Arquitetura e Projetos de Cloud Computing · Estácio',
      en: 'Postgraduate degree in Cloud Computing Architecture and Projects · Estácio',
    },
    detalhe: { pt: 'Pós-graduação cursada em paralelo ao trabalho', en: 'Postgraduate program taken alongside work' },
    inicio: '2020-01',
    fim: '2021-06',
    precisao: 'ano',
  },
  {
    id: 'mba',
    faixa: 'formacao',
    nome: { pt: 'MBA', en: 'MBA' },
    rotulo: { pt: 'MBA em Data Science e Analytics · USP/Esalq', en: 'MBA in Data Science and Analytics · USP/Esalq' },
    detalhe: { pt: 'MBA cursado em paralelo ao trabalho', en: 'MBA taken alongside work' },
    inicio: '2021-07',
    fim: '2023-12',
    precisao: 'ano',
  },
  {
    id: 'bit',
    faixa: 'projetos',
    nome: { pt: 'Bit', en: 'Bit' },
    rotulo: { pt: 'Bit · comunidade com jogos e economia virtual', en: 'Bit · community with games and a virtual economy' },
    detalhe: {
      pt: 'Projeto pessoal: bot em 2022, site em 2024, Discord em 2026',
      en: 'Personal project: bot in 2022, website in 2024, Discord in 2026',
    },
    inicio: '2022-01',
    fim: 'hoje',
    precisao: 'ano',
  },
  {
    id: 'harness-claude',
    faixa: 'projetos',
    nome: { pt: 'harness-claude', en: 'harness-claude' },
    rotulo: {
      pt: 'harness-claude · template público de workflow de agentes',
      en: 'harness-claude · public agent workflow template',
    },
    detalhe: {
      pt: 'Regras, hooks, skills e subagentes sobre o Claude Code, licença MIT',
      en: 'Rules, hooks, skills and subagents on top of Claude Code, MIT license',
    },
    inicio: '2026-01',
    fim: 'hoje',
    precisao: 'ano',
  },
  {
    id: 'diegomello-me',
    faixa: 'projetos',
    nome: { pt: 'diegomello.me', en: 'diegomello.me' },
    rotulo: { pt: 'diegomello.me · este portfólio', en: 'diegomello.me · this portfolio' },
    detalhe: { pt: 'Astro e Three.js, em português e inglês', en: 'Astro and Three.js, in Portuguese and English' },
    inicio: '2026-12',
    fim: 'hoje',
    precisao: 'mes',
  },
];

/** Meses desde o ano zero (`ano * 12 + mês - 1`): a régua em que as barras se comparam. */
export function indiceDoMes(mes: Mes): number {
  const corte = mes.lastIndexOf('-');
  return Number(mes.slice(0, corte)) * 12 + Number(mes.slice(corte + 1)) - 1;
}

function mesDoIndice(indice: number): Mes {
  return `${Math.floor(indice / 12)}-${NUMEROS_DO_MES[indice % 12] ?? '12'}`;
}

/** `'hoje'` vira o mês (UTC) de `agora`, a data do build; um mês fechado volta como está. */
export function resolverFim(fim: Fim, agora: Date): Mes {
  if (fim !== 'hoje') return fim;
  return mesDoIndice(agora.getUTCFullYear() * 12 + agora.getUTCMonth());
}

/** Item com início e fim em `indiceDoMes`, fim inclusivo. `atual` = o fim é `'hoje'`. */
export interface Barra {
  item: ItemDaLinhaDoTempo;
  inicio: number;
  fim: number;
  atual: boolean;
}

/** As barras de uma faixa em ordem de início, com "hoje" resolvido por `agora`; um fim antes do início vira o início. */
export function barrasDaFaixa(faixa: Faixa, agora: Date, itens: readonly ItemDaLinhaDoTempo[] = ITENS): Barra[] {
  return itens
    .filter((item) => item.faixa === faixa)
    .map((item) => {
      const inicio = indiceDoMes(item.inicio);
      return { item, inicio, fim: Math.max(inicio, indiceDoMes(resolverFim(item.fim, agora))), atual: item.fim === 'hoje' };
    })
    .sort((a, b) => a.inicio - b.inicio || a.fim - b.fim);
}

/**
 * Distribui barras em sub-linhas sem sobreposição: cada uma, em ordem de início, entra na primeira sub-linha cuja
 * última barra terminou ANTES do mês em que ela começa (terminar e começar no mesmo mês é sobreposição).
 */
export function distribuirEmSubLinhas<T extends { inicio: number; fim: number }>(barras: readonly T[]): T[][] {
  const linhas: T[][] = [];
  const ordenadas = [...barras].sort((a, b) => a.inicio - b.inicio || a.fim - b.fim);
  for (const barra of ordenadas) {
    const livre = linhas.find((linha) => {
      const ultima = linha[linha.length - 1];
      return ultima !== undefined && ultima.fim < barra.inicio;
    });
    if (livre) livre.push(barra);
    else linhas.push([barra]);
  }
  return linhas;
}

/** Onde o nome fica: dentro da barra, logo depois do fim dela ou logo antes do início. */
export type Lado = 'dentro' | 'direita' | 'esquerda';

/** Barra pronta para a tela: `esquerda` e `largura` em % do eixo. */
export interface BarraNaTela {
  id: string;
  nome: string;
  atual: boolean;
  esquerda: number;
  largura: number;
  lado: Lado;
}

/**
 * Largura (px) do eixo em que o lado de cada nome é decidido: o gráfico empilhado de um celular de ~370 px. Em tela
 * mais larga o eixo cresce mais que a letra (o modo de faixas paralelas só entra com 520 px de contêiner).
 */
export const LARGURA_DE_REFERENCIA = 320;
const LETRA_DO_NOME = 6;
const LETRA_DO_SELO = 5.4;
const SELO_FORA_DO_TEXTO = 13;
const FOLGA = 4;

/** Largura (px) que o nome ocupa na largura de referência: texto em mono 10 px, selo "atual" em mono 9 px e folgas. */
export function larguraDoRotulo(barra: Pick<BarraNaTela, 'nome' | 'atual'>, seloAtual: string): number {
  const selo = barra.atual ? seloAtual.length * LETRA_DO_SELO + SELO_FORA_DO_TEXTO : 0;
  return barra.nome.length * LETRA_DO_NOME + selo + 2 * FOLGA;
}

/** Marca de ano do eixo, em %. `secundaria` some no gráfico estreito; `visivel` falso = perto demais de "hoje". */
export interface MarcaDoEixo {
  ano: number;
  posicao: number;
  secundaria: boolean;
  visivel: boolean;
}

export interface LinhaDoTempoNaTela {
  faixas: { faixa: Faixa; subLinhas: BarraNaTela[][] }[];
  marcas: MarcaDoEixo[];
}

export interface TextosDoGrafico {
  atual: string;
}

const MESES_ATE_HOJE_SEM_ANO = 18;

type Intervalo = readonly [number, number];
const cruza = (a: Intervalo, b: Intervalo) => a[0] < b[1] - 0.01 && a[1] > b[0] + 0.01;

/**
 * Decide o lado do nome de cada barra, na largura de referência: dentro se cabe; senão à direita ou à esquerda, sem
 * cruzar outra barra nem outro nome. A barra que não acha lugar desce para uma sub-linha nova; sozinha numa
 * sub-linha, fica com o lado mais largo.
 */
function posicionar(subLinhas: Barra[][], paraTela: (barra: Barra) => Omit<BarraNaTela, 'lado'>, selo: string): BarraNaTela[][] {
  const fila = subLinhas.map((linha) => [...linha]);
  const prontas: BarraNaTela[][] = [];
  const px = (pct: number) => (pct / 100) * LARGURA_DE_REFERENCIA;
  for (let i = 0; i < fila.length; i++) {
    const linha = fila[i] ?? [];
    const corpos = linha.map((barra) => {
      const tela = paraTela(barra);
      const corpo: Intervalo = [px(tela.esquerda), px(tela.esquerda + tela.largura)];
      return { barra, tela, corpo };
    });
    const nomesFora: Intervalo[] = [];
    const colocadas: BarraNaTela[] = [];
    const sobras: Barra[] = [];
    const ladoMaisLargo = ([x0, x1]: Intervalo): Lado => (x0 > LARGURA_DE_REFERENCIA - x1 ? 'esquerda' : 'direita');
    for (const atual of corpos) {
      const largura = larguraDoRotulo(atual.tela, selo);
      const [x0, x1] = atual.corpo;
      const livre = (caixa: Intervalo) =>
        caixa[0] >= -0.01 &&
        caixa[1] <= LARGURA_DE_REFERENCIA + 0.01 &&
        corpos.every((outro) => outro === atual || !cruza(caixa, outro.corpo)) &&
        nomesFora.every((nome) => !cruza(caixa, nome));
      const fora: [Lado, Intervalo][] = [
        ['direita', [x1, x1 + largura]],
        ['esquerda', [x0 - largura, x0]],
      ];
      const escolhido = largura <= x1 - x0 + 0.01 ? undefined : fora.find(([, caixa]) => livre(caixa));
      if (largura <= x1 - x0 + 0.01) {
        colocadas.push({ ...atual.tela, lado: 'dentro' });
      } else if (escolhido !== undefined) {
        nomesFora.push(escolhido[1]);
        colocadas.push({ ...atual.tela, lado: escolhido[0] });
      } else if (linha.length === 1) {
        colocadas.push({ ...atual.tela, lado: ladoMaisLargo(atual.corpo) });
      } else {
        sobras.push(atual.barra);
      }
    }
    const semAvanco = colocadas.length === 0 ? corpos[0] : undefined;
    if (semAvanco !== undefined) {
      colocadas.push({ ...semAvanco.tela, lado: ladoMaisLargo(semAvanco.corpo) });
      sobras.shift();
    }
    prontas.push(colocadas);
    if (sobras.length > 0) fila.push(sobras);
  }
  return prontas.filter((linha) => linha.length > 0);
}

/**
 * Desenho da linha do tempo para `agora` (a data do build): eixo de janeiro do primeiro ano até o fim do mês de hoje,
 * faixas em sub-linhas e o lado do nome de cada barra. Posições em % do eixo, sem arredondar.
 */
export function montarLinhaDoTempo(
  agora: Date,
  idioma: Idioma,
  textos: TextosDoGrafico,
  itens: readonly ItemDaLinhaDoTempo[] = ITENS,
): LinhaDoTempoNaTela {
  const primeiroAno = Math.min(...itens.map((item) => Math.floor(indiceDoMes(item.inicio) / 12)));
  const inicioDoEixo = primeiroAno * 12;
  const ultimoFim = Math.max(...FAIXAS.flatMap((faixa) => barrasDaFaixa(faixa, agora, itens).map((barra) => barra.fim)));
  const fimDoEixo = Math.max(indiceDoMes(resolverFim('hoje', agora)), ultimoFim) + 1;
  const total = fimDoEixo - inicioDoEixo;
  const pct = (meses: number) => (meses / total) * 100;
  const paraTela = (barra: Barra): Omit<BarraNaTela, 'lado'> => ({
    id: barra.item.id,
    nome: barra.item.nome[idioma],
    atual: barra.atual,
    esquerda: pct(barra.inicio - inicioDoEixo),
    largura: pct(barra.fim + 1 - barra.inicio),
  });
  const faixas = FAIXAS.map((faixa) => ({
    faixa,
    subLinhas: posicionar(distribuirEmSubLinhas(barrasDaFaixa(faixa, agora, itens)), paraTela, textos.atual),
  }));
  const ultimoAno = Math.floor((fimDoEixo - 1) / 12);
  const marcas: MarcaDoEixo[] = [];
  for (let ano = primeiroAno; ano <= ultimoAno; ano++) {
    marcas.push({
      ano,
      posicao: pct(ano * 12 - inicioDoEixo),
      secundaria: (ano - primeiroAno) % 3 !== 0,
      visivel: fimDoEixo - ano * 12 >= MESES_ATE_HOJE_SEM_ANO,
    });
  }
  return { faixas, marcas };
}

export interface TextosDoPeriodo {
  hoje: string;
  ate: string;
}

const LOCALIDADE: Record<Idioma, string> = { pt: 'pt-BR', en: 'en-US' };

function mesNaData(mes: Mes): Date {
  const indice = indiceDoMes(mes);
  return new Date(Date.UTC(Math.floor(indice / 12), indice % 12, 1));
}

function pontaCurta(mes: Mes, item: ItemDaLinhaDoTempo, idioma: Idioma): string {
  const ano = String(Math.floor(indiceDoMes(mes) / 12));
  if (item.precisao === 'ano') return ano;
  const nome = new Intl.DateTimeFormat(LOCALIDADE[idioma], { month: 'short', timeZone: 'UTC' }).format(mesNaData(mes));
  return `${nome.replace('.', '')} ${ano}`;
}

function pontaLonga(mes: Mes, item: ItemDaLinhaDoTempo, idioma: Idioma): string {
  if (item.precisao === 'ano') return String(Math.floor(indiceDoMes(mes) / 12));
  return new Intl.DateTimeFormat(LOCALIDADE[idioma], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(mesNaData(mes));
}

/** Período para a tela: "nov 2015 – jun 2021", "2015 – 2018", "jul 2021 – hoje". */
export function periodoCurto(item: ItemDaLinhaDoTempo, idioma: Idioma, textos: TextosDoPeriodo): string {
  const fim = item.fim === 'hoje' ? textos.hoje : pontaCurta(item.fim, item, idioma);
  return `${pontaCurta(item.inicio, item, idioma)} – ${fim}`;
}

/** Período para leitor de tela: "julho de 2021 até hoje", "July 2021 to today", "2021 até 2023". */
export function periodoLongo(item: ItemDaLinhaDoTempo, idioma: Idioma, textos: TextosDoPeriodo): string {
  const fim = item.fim === 'hoje' ? textos.hoje : pontaLonga(item.fim, item, idioma);
  return `${pontaLonga(item.inicio, item, idioma)} ${textos.ate} ${fim}`;
}
