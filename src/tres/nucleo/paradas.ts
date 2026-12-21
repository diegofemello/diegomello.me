import { CAPITULOS_3D } from '../../conteudo/ids';
import { BARRA_DO_TOPO, rolagemParaLeitura } from './celular';
import type { GeometriaDaPagina } from './rolagem';

/** Trecho do documento em px (topo e altura). */
export interface Faixa {
  topo: number;
  altura: number;
}

/**
 * Parada de rolagem: a janela pode ficar com o topo em qualquer ponto de `de` a `ate` (iguais quando a parada é
 * um ponto só; `ate` maior quando o conteúdo é mais alto que a janela e a rolagem dentro dele é livre).
 */
export interface Parada {
  rotulo: string;
  de: number;
  ate: number;
}

export interface EntradaDasParadas {
  geometria: GeometriaDaPagina;
  alturaJanela: number;
  vista: Faixa | null;
  fichas: Faixa | null;
  contato: Faixa | null;
  /** `'mergulho'`: o portão da sala está fechado e a lista termina na última parada do mergulho. */
  limite?: 'mergulho';
}

/** Fração da abertura sob o meio da janela em que o painel de leitura está inteiro (janela de 0,40 a 0,52). */
export const FRACAO_DA_ABERTURA = 0.46;
/** Fração de cada capítulo em que o painel está inteiro (janela de 0,12 a 0,52). */
export const FRACAO_DO_CAPITULO = 0.32;
/** Frações da descida do mergulho: a dobra, o globo inteiro e a aproximação do Rio, antes do clarão (0,78 a 0,84). */
export const DESCIDAS_DO_MERGULHO = [0.3, 0.5, 0.68] as const;

/** Capítulos lidos num painel, na ordem da página (`CAPITULOS_3D`): as paradas só andam para a frente. */
const CAPITULOS_COM_PAINEL = CAPITULOS_3D.filter((id) => id !== 'abertura' && id !== 'mergulho' && id !== 'sala');
const PASSOS_DA_SALA = 5;
const BORDA_DO_PASSEIO = [0.04, 0.96] as const;
const FOLGA_DO_TOPO = BARRA_DO_TOPO + 16;

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

/** Inverso do degrau suave: o `x` em [0, 1] cujo `t*t*(3-2t)` vale `s`. */
function inversoDoDegrau(s: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * limitar(s, 0, 1)) / 3);
}

function aoLongoDaPagina(paradas: Parada[], limite: 'mergulho' | undefined): Parada[] {
  const saida: Parada[] = [];
  for (const parada of paradas) {
    const anterior = saida.at(-1);
    if (anterior && parada.de <= anterior.de) continue;
    saida.push(parada);
  }
  if (limite !== 'mergulho') return saida;
  const ultima = ultimaDoMergulho(saida);
  return ultima < 0 ? saida : saida.slice(0, ultima + 1);
}

/** Índice da última parada do mergulho (`mergulho-<n>`) na lista, ou -1. */
export function ultimaDoMergulho(paradas: readonly Parada[]): number {
  for (let k = paradas.length - 1; k >= 0; k--) if (paradas[k]?.rotulo.startsWith('mergulho-')) return k;
  return -1;
}

/**
 * Paradas do layout de celular (painel inferior): o hero, a leitura da abertura, cada capítulo com o painel inteiro,
 * as etapas do mergulho, os passos do passeio da sala, a faixa das fichas e a faixa do contato. As rolagens vêm da
 * geometria medida, pela mesma conta que o 3D usa para saber qual seção está sob o meio da janela.
 */
export function paradasDoCelular(entrada: EntradaDasParadas): Parada[] {
  const { geometria, alturaJanela: janela, vista, fichas, contato } = entrada;
  const maximo = Math.max(0, geometria.alturaDocumento - janela);
  const ponto = (rotulo: string, rolagem: number): Parada => {
    const de = limitar(rolagem, 0, maximo);
    return { rotulo, de, ate: de };
  };
  const naSecao = (id: string, fracao: number): number | null => {
    const k = CAPITULOS_3D.findIndex((c) => c === id);
    const topo = geometria.topos[k];
    const altura = geometria.alturas[k];
    return k < 0 || topo === undefined || altura === undefined ? null : rolagemParaLeitura(topo, altura, janela, fracao);
  };

  const paradas: Parada[] = [ponto('hero', 0)];
  const abertura = naSecao('abertura', FRACAO_DA_ABERTURA);
  if (abertura !== null) paradas.push(ponto('abertura', abertura));
  for (const id of CAPITULOS_COM_PAINEL) {
    const rolagem = naSecao(id, FRACAO_DO_CAPITULO);
    if (rolagem !== null) paradas.push(ponto(id, rolagem));
  }
  DESCIDAS_DO_MERGULHO.forEach((descida, k) => {
    const rolagem = naSecao('mergulho', descida);
    if (rolagem !== null) paradas.push(ponto(`mergulho-${k + 1}`, rolagem));
  });

  if (vista) {
    const salaK = CAPITULOS_3D.findIndex((c) => c === 'sala');
    const topoDaSala = geometria.topos[salaK];
    for (let k = 0; k <= PASSOS_DA_SALA; k++) {
      const fracao = BORDA_DO_PASSEIO[0] + (BORDA_DO_PASSEIO[1] - BORDA_DO_PASSEIO[0]) * inversoDoDegrau(k / PASSOS_DA_SALA);
      let rolagem = vista.topo + fracao * vista.altura - janela / 2;
      if (k === 0 && topoDaSala !== undefined) rolagem = Math.min(rolagem, topoDaSala);
      paradas.push(ponto(`sala-${k + 1}`, rolagem));
    }
  }
  if (fichas) {
    const de = limitar(fichas.topo - FOLGA_DO_TOPO, 0, maximo);
    paradas.push({ rotulo: 'fichas', de, ate: limitar(fichas.topo + fichas.altura - janela + 16, de, maximo) });
  }
  if (contato) {
    const de = limitar(contato.topo, 0, maximo);
    paradas.push({ rotulo: 'contato', de, ate: maximo });
  }
  return aoLongoDaPagina(paradas, entrada.limite);
}

export interface EntradaDasParadasDoDesktop extends EntradaDasParadas {
  /**
   * Faixa do texto de cada seção 3D, na ordem de `CAPITULOS_3D` (null onde não há): do topo do primeiro bloco ao
   * fim do último (texto, extras e "ver tudo"), já na posição que ocupa quando a seção é lida.
   */
  conteudos: readonly (Faixa | null)[];
}

/**
 * No desktop a primeira etapa vem antes: da última parada da seção anterior (a 2ª dos números) até 0,3 seriam 1,66
 * janela; até 0,24, 1,46 (medido a 1280x800).
 */
const DESCIDAS_DO_MERGULHO_NO_DESKTOP = [0.24, 0.5, 0.68] as const;
/**
 * Seção mais alta que isso (em janelas) é uma seção de texto preso (a dos números): o 3D anda enquanto o texto fica
 * parado, então ela tem dois momentos, o começo e o fim do trecho em que a câmera ainda está na etapa dela.
 */
const SECAO_ALTA_DO_DESKTOP = 1.5;
const MOMENTOS_DA_SECAO_ALTA = [0.26, 0.6] as const;
const FOLGA_DO_TEXTO = 24;
const REPOUSO_DO_CAPITULO = [0.02, 0.58] as const;
const AVANCO_DO_CONTEUDO_ALTO = 0.85;
/** Quanto (em janelas) a primeira etapa do mergulho anda a mais para o texto da seção não ficar cortado no topo. */
const AVANCO_PARA_SOLTAR_O_TEXTO = 0.2;
const FOLGA_DO_TEXTO_QUE_SAIU = 8;

/**
 * Paradas (pontos) que cobrem o trecho de `topo` a `base` quando ele é mais alto que a janela: a primeira com o topo
 * à vista, a última com a base à vista e, entre elas, passos de no máximo 85% da janela, de modo que todo o trecho
 * aparece em alguma parada. Cabendo na janela, é uma parada só, em `topo`.
 */
function pontosQueCobrem(rotulo: string, topo: number, base: number, janela: number): Parada[] {
  const inicio = Math.min(topo, base - janela);
  const passos = base - inicio <= janela + 0.5 ? 1 : Math.ceil((base - janela - inicio) / (AVANCO_DO_CONTEUDO_ALTO * janela)) + 1;
  return Array.from({ length: passos }, (_, k) => {
    const de = passos === 1 ? inicio : inicio + ((base - janela - inicio) * k) / (passos - 1);
    return { rotulo: k === 0 ? rotulo : `${rotulo}-${k + 1}`, de, ate: de };
  });
}

function paradasDoCapituloNoDesktop(rotulo: string, secao: Faixa, texto: Faixa, janela: number): Parada[] {
  const topo = texto.topo - FOLGA_DO_TEXTO;
  const base = texto.topo + texto.altura + FOLGA_DO_TEXTO;
  if (base - topo > janela) return pontosQueCobrem(rotulo, topo, base, janela);
  const repousoDe = secao.topo + REPOUSO_DO_CAPITULO[0] * secao.altura - janela / 2;
  const repousoAte = secao.topo + REPOUSO_DO_CAPITULO[1] * secao.altura - janela / 2;
  const menor = Math.max(base - janela, repousoDe);
  const maior = Math.min(topo, repousoAte);
  const centro = (topo + base) / 2 - janela / 2;
  const rolagem = menor <= maior ? limitar(centro, menor, maior) : limitar(centro, base - janela, topo);
  return [{ rotulo, de: rolagem, ate: rolagem }];
}

/** A rolagem, ou um pouco além dela se ali o topo da janela corta o texto e ele acaba logo depois. */
function semCortarOTexto(rolagem: number, texto: Faixa | null | undefined, janela: number): number {
  if (!texto) return rolagem;
  const fim = texto.topo + texto.altura + FOLGA_DO_TEXTO_QUE_SAIU;
  return texto.topo < rolagem && fim > rolagem && fim - rolagem <= AVANCO_PARA_SOLTAR_O_TEXTO * janela ? fim : rolagem;
}

/**
 * Paradas do layout de desktop, todas pontos: o hero, cada capítulo com o texto inteiro na janela e o 3D em repouso (a
 * rolagem que centraliza o texto, presa ao trecho em que a seção ainda está na etapa dela), as etapas do mergulho, a
 * sala e o contato. Conteúdo mais alto que a janela vira uma sequência de paradas que se sobrepõem (`pontosQueCobrem`),
 * então nada fica inalcançável e cada gesto ainda anda uma parada só.
 */
export function paradasDoDesktop(entrada: EntradaDasParadasDoDesktop): Parada[] {
  const { geometria, alturaJanela: janela, contato, conteudos } = entrada;
  const maximo = Math.max(0, geometria.alturaDocumento - janela);
  const presa = (parada: Parada): Parada => {
    const de = limitar(parada.de, 0, maximo);
    return { rotulo: parada.rotulo, de, ate: de };
  };
  const paradas: Parada[] = [presa({ rotulo: 'hero', de: 0, ate: 0 })];
  for (const id of CAPITULOS_COM_PAINEL) {
    const k = CAPITULOS_3D.findIndex((c) => c === id);
    const topo = geometria.topos[k];
    const altura = geometria.alturas[k];
    const texto = conteudos[k];
    if (topo === undefined || altura === undefined || !texto) continue;
    if (altura > SECAO_ALTA_DO_DESKTOP * janela) {
      MOMENTOS_DA_SECAO_ALTA.forEach((fracao, momento) => {
        const rolagem = rolagemParaLeitura(topo, altura, janela, fracao);
        paradas.push(presa({ rotulo: momento === 0 ? id : `${id}-${momento + 1}`, de: rolagem, ate: rolagem }));
      });
      continue;
    }
    paradas.push(...paradasDoCapituloNoDesktop(id, { topo, altura }, texto, janela).map(presa));
  }
  const mergulhoK = CAPITULOS_3D.findIndex((c) => c === 'mergulho');
  const topoDoMergulho = geometria.topos[mergulhoK];
  const alturaDoMergulho = geometria.alturas[mergulhoK];
  if (topoDoMergulho !== undefined && alturaDoMergulho !== undefined) {
    DESCIDAS_DO_MERGULHO_NO_DESKTOP.forEach((descida, k) => {
      const daDescida = rolagemParaLeitura(topoDoMergulho, alturaDoMergulho, janela, descida);
      const rolagem = k === 0 ? semCortarOTexto(daDescida, conteudos[mergulhoK], janela) : daDescida;
      paradas.push(presa({ rotulo: `mergulho-${k + 1}`, de: rolagem, ate: rolagem }));
    });
  }
  const salaK = CAPITULOS_3D.findIndex((c) => c === 'sala');
  const topoDaSala = geometria.topos[salaK];
  const alturaDaSala = geometria.alturas[salaK];
  if (topoDaSala !== undefined && alturaDaSala !== undefined) {
    paradas.push(...pontosQueCobrem('sala', topoDaSala, topoDaSala + alturaDaSala, janela).map(presa));
  }
  if (contato) paradas.push(...pontosQueCobrem('contato', contato.topo, geometria.alturaDocumento, janela).map(presa));
  return aoLongoDaPagina(paradas, entrada.limite);
}

/**
 * Destino de um passo discreto da roda do mouse (as paradas do desktop são pontos): a parada seguinte, ou a anterior,
 * em relação à rolagem atual; no meio de uma animação, a mais próxima na direção. `null` nas pontas da página.
 */
export function proximaParada(paradas: readonly Parada[], rolagem: number, direcao: 1 | -1): number | null {
  const TOLERANCIA = 2;
  if (direcao > 0) return paradas.find((p) => p.de > rolagem + TOLERANCIA)?.de ?? null;
  return [...paradas].reverse().find((p) => p.de < rolagem - TOLERANCIA)?.de ?? null;
}
/**
 * A rolagem está dentro de uma faixa livre (`Parada` com `ate > de`, como o contato no celular) e ainda anda no sentido
 * do gesto: a roda ali é nativa. Na borda da faixa, no sentido de sair, é falso e vale o passo à parada vizinha. Usa a
 * mesma tolerância de `proximaParada`; parada sem faixa nunca segura a roda.
 */
export function rolaNaFaixa(paradas: readonly Parada[], rolagem: number, direcao: 1 | -1): boolean {
  const TOLERANCIA = 2;
  return paradas.some(
    (p) =>
      p.ate > p.de &&
      rolagem >= p.de - TOLERANCIA &&
      rolagem <= p.ate + TOLERANCIA &&
      (direcao > 0 ? rolagem < p.ate - TOLERANCIA : rolagem > p.de + TOLERANCIA),
  );
}

export interface EstadoDaRoda {
  ultimoEm: number;
  travadoAte: number;
  passoDado: boolean;
  acumulado: number;
}

export const RODA_PARADA: EstadoDaRoda = { ultimoEm: -Infinity, travadoAte: 0, passoDado: false, acumulado: 0 };

export interface EventoDaRoda {
  deltaX: number;
  deltaY: number;
  agora: number;
  nativo: boolean;
}

export interface DecisaoDaRoda {
  decisao: 'passo' | 'engolir' | 'nativo';
  direcao: 1 | -1;
  estado: EstadoDaRoda;
}

export const DURACAO_DO_PASSO_MS = 700;
export const SILENCIO_DO_GESTO_MS = 150;
export const RUIDO_DA_RODA_PX = 4;

/**
 * Decide o que fazer com um evento de roda vertical no desktop. Todo valor de `deltaY` (de qualquer modo e fracionário
 * incluído) é intenção de passo; o passo trava até a animação acabar (`DURACAO_DO_PASSO_MS`) e o gesto ficar
 * `SILENCIO_DO_GESTO_MS` sem evento, então o embalo do trackpad e a roda girada sem parar valem um passo só. Delta
 * acumulado abaixo de `RUIDO_DA_RODA_PX` no gesto é ruído e não anda. Roda horizontal ou `nativo` fica com o navegador.
 */
export function decidirRoda(estado: EstadoDaRoda, evento: EventoDaRoda): DecisaoDaRoda {
  const direcao: 1 | -1 = evento.deltaY < 0 ? -1 : 1;
  if (evento.nativo || Math.abs(evento.deltaY) <= Math.abs(evento.deltaX)) return { decisao: 'nativo', direcao, estado };
  const novoGesto = evento.agora - estado.ultimoEm >= SILENCIO_DO_GESTO_MS;
  const destravado = evento.agora >= estado.travadoAte;
  const passoDado = novoGesto && destravado ? false : estado.passoDado;
  const acumulado = novoGesto ? Math.abs(evento.deltaY) : estado.acumulado + Math.abs(evento.deltaY);
  const base = { ultimoEm: evento.agora, travadoAte: estado.travadoAte, passoDado, acumulado };
  if (!destravado || passoDado || acumulado < RUIDO_DA_RODA_PX) return { decisao: 'engolir', direcao, estado: base };
  return {
    decisao: 'passo',
    direcao,
    estado: { ...base, travadoAte: evento.agora + DURACAO_DO_PASSO_MS, passoDado: true },
  };
}