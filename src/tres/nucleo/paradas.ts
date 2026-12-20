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
}

/** Fração da abertura sob o meio da janela em que o painel de leitura está inteiro (janela de 0,40 a 0,52). */
export const FRACAO_DA_ABERTURA = 0.46;
/** Fração de cada capítulo em que o painel está inteiro (janela de 0,12 a 0,52). */
export const FRACAO_DO_CAPITULO = 0.32;
/** Frações da descida do mergulho: a dobra, o globo inteiro e a aproximação do Rio, antes do clarão (0,78 a 0,84). */
export const DESCIDAS_DO_MERGULHO = [0.3, 0.5, 0.68] as const;

const CAPITULOS_COM_PAINEL = ['bit', 'harness', 'firjan', 'numeros', 'trajetoria'] as const;
const PASSOS_DA_SALA = 5;
const BORDA_DO_PASSEIO = [0.04, 0.96] as const;
const FOLGA_DO_TOPO = BARRA_DO_TOPO + 16;

const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

/** Inverso do degrau suave: o `x` em [0, 1] cujo `t*t*(3-2t)` vale `s`. */
function inversoDoDegrau(s: number): number {
  return 0.5 - Math.sin(Math.asin(1 - 2 * limitar(s, 0, 1)) / 3);
}

function aoLongoDaPagina(paradas: Parada[]): Parada[] {
  const saida: Parada[] = [];
  for (const parada of paradas) {
    const anterior = saida.at(-1);
    if (anterior && parada.de <= anterior.de) continue;
    saida.push(parada);
  }
  return saida;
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
  return aoLongoDaPagina(paradas);
}
