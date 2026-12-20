import * as THREE from 'three';
import type { Idioma } from '../../conteudo/ids';
import {
  carregarContribuicoes,
  type DiaDeContribuicao,
  diasComContribuicao,
  partesDoDia,
  PRAZO_DA_BUSCA_MS,
  recorde,
  resumoDoGrafico,
  rotuloDoUltimoDia,
  rotulosDeMes,
} from '../../dados/contribuicoes';
import { numeroCurto } from '../../dados/formato';
import urlDaCopia from '../../dados/snapshot/contribuicoes.json?url&no-inline';
import { suavizar } from '../nucleo/montagem';
import { estadoDosPaineis } from '../nucleo/paineis';
import { precompilar } from '../nucleo/precompilar';
import { suavizarDegrau } from '../nucleo/rolagem';
import type { Capitulo, CenaDoCapitulo, Palco, VisaoDaCamera } from '../nucleo/tipos';
import { criarAleatorio, SEMENTE, type Vetor } from '../particulas/formas';
import { caixasDeLeitura } from '../particulas/mascara';
import { nebulosaMontada } from '../particulas/nebulosa';
import { matrizDaParalaxe, rotacaoDaParalaxe } from '../particulas/paralaxe';
import {
  type CaixaNaTela,
  criarAncora,
  criarCamadaDeRotulos,
  criarRotulo,
  decidirRotulo,
  posicionar,
  projetar,
  retangulosDoTexto,
  type Rotulo,
} from '../particulas/rotulos';
import { MASCARA } from '../particulas/shaders';

/** Passo da grade (semana em x, dia da semana em z) e lado da coluna, como no protótipo. */
const PASSO = 0.31;
const LADO = 0.24;
const ALTURA_MAXIMA = 3.6;
const ALTURA_DO_ZERO = 0.03;
const BASE_Y = -1.2;
/** Altura mínima do alvo do ponteiro: o dia sem contribuição também mostra a dica. */
const ALTURA_MINIMA_DO_ALVO = 0.12;
/**
 * Proporção (largura/altura) para a qual o enquadramento do desktop foi medido (1440×900). Mais estreita que ela,
 * a câmera recua na mesma razão e o ano inteiro continua na tela.
 */
const ASPECTO_DE_REFERENCIA = 1.6;
/** Solidez a partir da qual o gráfico responde ao ponteiro (as colunas já subiram). */
const SOLIDEZ_DA_DICA = 0.9;
/** Toque curto (tempo e deslocamento) que abre a dica; mais longo ou arrastado é rolagem. */
const TOQUE_MS = 320;
const TOQUE_PX = 6;
/** Alvos do ponteiro que nunca abrem a dica: controles, cabeçalho e o painel do celular. */
const OBSTACULOS = 'a, button, input, textarea, select, label, summary, dialog, body > header, html[data-painel="on"] .painel';
const APAGAR_SOB_TEXTO = '0.95';
const TOM = '#5ee0c1';
const COR_DOS_MESES = '#8d93a6';

const VERTICE_DAS_COLUNAS = `
attribute float aDia;
attribute float aValor;
attribute float aId;
uniform float uSolido;
uniform float uRealce;
varying vec3 vNormal;
varying vec2 vUv;
varying float vY;
varying float vValor;
varying float vRealce;
varying vec4 vClip;
void main() {
  float g = clamp(uSolido * 1.5 - aDia * 0.5, 0.0, 1.0);
  g = 1.0 - pow(1.0 - g, 3.0);
  vec3 p = position;
  p.y *= max(g, 0.002);
  vNormal = normal;
  vUv = uv;
  vY = position.y;
  vValor = aValor;
  vRealce = step(abs(aId - uRealce), 0.5);
  vClip = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  gl_Position = vClip;
}`;

const FRAGMENTO_DAS_COLUNAS = `
${MASCARA}
uniform float uSolido;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uZero;
varying vec3 vNormal;
varying vec2 vUv;
varying float vY;
varying float vValor;
varying float vRealce;
varying vec4 vClip;
void main() {
  vec3 n = normalize(vNormal);
  float topo = step(0.5, n.y);
  float luz = topo > 0.5 ? 1.0 : (n.z > 0.5 ? 0.56 : (abs(n.x) > 0.5 ? 0.36 : 0.25));
  vec3 c = mix(uC0, uC1, smoothstep(0.05, 0.8, vValor));
  c = mix(c, uC2, smoothstep(0.76, 1.0, vValor));
  if (vValor < 0.001) c = uZero;
  float gradiente = topo > 0.5 ? 1.0 : mix(0.3, 1.0, vY * vY);
  vec3 cor = c * luz * gradiente;
  float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float aresta = 1.0 - smoothstep(0.0, fwidth(e) * 1.6, e);
  cor += c * aresta * (topo > 0.5 ? 0.6 : 0.2) + c * 0.3 * vValor * topo;
  cor *= 1.0 + vRealce * 1.1;
  cor *= smoothstep(0.0, 0.35, uSolido);
  gl_FragColor = vec4(cor * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

const VERTICE_DO_PEDESTAL = `
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vClip;
void main() {
  vNormal = normal;
  vUv = uv;
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
}`;

const FRAGMENTO_DO_PEDESTAL = `
${MASCARA}
uniform float uSolido;
uniform vec3 uCor;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vClip;
void main() {
  vec3 n = normalize(vNormal);
  float topo = step(0.5, n.y);
  float luz = topo > 0.5 ? 1.0 : (n.z > 0.5 ? 0.55 : 0.38);
  float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float aresta = 1.0 - smoothstep(0.0, fwidth(e) * 1.6, e);
  vec3 cor = (uCor * luz + uCor * 2.4 * aresta * topo) * smoothstep(0.0, 0.5, uSolido);
  gl_FragColor = vec4(cor * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)), 1.0);
  #include <colorspace_fragment>
}`;

const VERTICE_DA_LINHA = `
varying vec4 vClip;
void main() {
  vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = vClip;
}`;

const FRAGMENTO_DA_LINHA = `
${MASCARA}
uniform vec3 uCor;
uniform float uOpacidade;
varying vec4 vClip;
void main() {
  gl_FragColor = vec4(uCor, uOpacidade * (1.0 - ${APAGAR_SOB_TEXTO} * sobTexto(vClip)));
  #include <colorspace_fragment>
}`;

/** Onde cada dia fica: semana em x (centrada), dia da semana em z, altura pela raiz de n/recorde (zero = 0,03). */
interface Disposicao {
  total: number;
  xs: Float32Array;
  zs: Float32Array;
  alturas: Float32Array;
  valores: Float32Array;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

function dispor(dias: readonly DiaDeContribuicao[], maximo: number): Disposicao {
  const total = dias.length;
  const primeiro = new Date(`${dias[0]?.data ?? '1970-01-01'}T12:00:00Z`).getUTCDay();
  const semanas = Math.floor((total - 1 + primeiro) / 7) + 1;
  const centro = (semanas - 1) / 2;
  const xs = new Float32Array(total);
  const zs = new Float32Array(total);
  const alturas = new Float32Array(total);
  const valores = new Float32Array(total);
  dias.forEach((dia, d) => {
    xs[d] = (Math.floor((d + primeiro) / 7) - centro) * PASSO;
    zs[d] = (((d + primeiro) % 7) - 3) * PASSO;
    valores[d] = dia.n > 0 && maximo > 0 ? Math.sqrt(dia.n / maximo) : 0;
    alturas[d] = dia.n > 0 ? (valores[d] ?? 0) * ALTURA_MAXIMA : ALTURA_DO_ZERO;
  });
  return {
    total,
    xs,
    zs,
    alturas,
    valores,
    x0: (xs[0] ?? 0) - 0.27,
    x1: (xs[total - 1] ?? 0) + 0.27,
    z0: -3 * PASSO - 0.27,
    z1: 3 * PASSO + 0.27,
  };
}

function geometriaDasColunas(disposicao: Disposicao): THREE.BoxGeometry {
  const geometria = new THREE.BoxGeometry(1, 1, 1);
  geometria.translate(0, 0.5, 0);
  const { total } = disposicao;
  const dia = new Float32Array(total);
  const id = new Float32Array(total);
  for (let d = 0; d < total; d++) {
    dia[d] = d / total;
    id[d] = d;
  }
  geometria.setAttribute('aDia', new THREE.InstancedBufferAttribute(dia, 1));
  geometria.setAttribute('aValor', new THREE.InstancedBufferAttribute(disposicao.valores.slice(), 1));
  geometria.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 1));
  return geometria;
}

function geometriaDasDivisorias(disposicao: Disposicao, inicios: readonly number[]): THREE.BufferGeometry {
  const posicoes: number[] = [];
  for (const d of inicios) {
    const x = (disposicao.xs[d] ?? 0) - 0.155;
    posicoes.push(x, BASE_Y + 0.003, disposicao.z0 + 0.04, x, BASE_Y + 0.003, disposicao.z1 - 0.04);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  return geometria;
}

/**
 * Forma das partículas (estágio 4 do protótipo): 20% num dia qualquer, no chão; o resto sorteado pelo peso das
 * contribuições, no topo da coluna (38%) ou ao longo dela. Cor da rampa do gráfico pela raiz de n/recorde, já com
 * o brilho variado que a nebulosa não aplica às formas registradas. RGB linear.
 */
function gerarFormaDasColunas(
  total: number,
  dias: readonly DiaDeContribuicao[],
  disposicao: Disposicao,
): { posicoes: Float32Array; cores: Float32Array } {
  const rnd = criarAleatorio(SEMENTE + 15);
  const acumulado = new Float64Array(dias.length);
  let soma = 0;
  dias.forEach((dia, d) => {
    soma += dia.n;
    acumulado[d] = soma;
  });
  const posicoes = new Float32Array(total * 3);
  const cores = new Float32Array(total * 3);
  for (let k = 0; k < total; k++) {
    let d: number;
    let h: number;
    let w: number;
    if (rnd() < 0.2 || soma === 0) {
      d = Math.floor(rnd() * dias.length);
      h = 0;
      w = 0.04;
    } else {
      const alvo = rnd() * soma;
      let baixo = 0;
      let alto = dias.length - 1;
      while (baixo < alto) {
        const meio = (baixo + alto) >> 1;
        if ((acumulado[meio] ?? 0) < alvo) baixo = meio + 1;
        else alto = meio;
      }
      d = baixo;
      const altura = disposicao.alturas[d] ?? 0;
      h = rnd() < 0.38 ? altura : rnd() * altura;
      w = disposicao.valores[d] ?? 0;
    }
    posicoes[k * 3] = (disposicao.xs[d] ?? 0) + (rnd() - 0.5) * 0.15;
    posicoes[k * 3 + 1] = BASE_Y + h;
    posicoes[k * 3 + 2] = (disposicao.zs[d] ?? 0) + (rnd() - 0.5) * 0.15;
    const a = suavizarDegrau(0, 0.55, w);
    const b = suavizarDegrau(0.72, 1, w);
    const brilho = 1.35 * (0.35 + 0.4 * rnd());
    const r = 0.12 + (0.37 - 0.12) * a;
    const g = 0.3 + (0.9 - 0.3) * a;
    const bl = 0.28 + (0.77 - 0.28) * a;
    cores[k * 3] = (r + (1 - r) * b) * brilho;
    cores[k * 3 + 1] = (g + (0.93 - g) * b) * brilho;
    cores[k * 3 + 2] = (bl + (0.7 - bl) * b) * brilho;
  }
  return { posicoes, cores };
}

/**
 * Marca fixa do gráfico (mês, recorde, hoje): ponto no desktop e no celular; `aDireita` = alinhada pela direita no
 * celular. `espelho`: se a marca não couber no ponto, tenta este, alinhada pela direita (o recorde perto da borda).
 * `dia`: índice do dia que a marca nomeia (-1 = nenhum); com a dica aberta nesse dia, a marca se apaga.
 */
interface Marca {
  rotulo: Rotulo;
  desktop: Vetor;
  celular: Vetor;
  aDireita: boolean;
  espelho: Vetor | null;
  dia: number;
}

/**
 * Dica do dia sob o ponteiro: o valor grande e o resto do rótulo do dia. Mora numa camada própria (`aria-hidden`,
 * sem ponteiro) acima do texto da página e abaixo do painel e da barra do celular: prefere as posições livres e só
 * cobre o texto, de passagem, quando nenhuma cabe.
 */
interface Dica {
  camada: HTMLDivElement;
  elemento: HTMLDivElement;
  valor: HTMLSpanElement;
  texto: HTMLSpanElement;
  largura: number;
  altura: number;
  opacidade: string;
  transformacao: string;
}

const CAMADA_DA_DICA = '2';

function criarDica(): Dica {
  const camada = criarCamadaDeRotulos();
  camada.style.zIndex = CAMADA_DA_DICA;
  const elemento = document.createElement('div');
  Object.assign(elemento.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    whiteSpace: 'nowrap',
    opacity: '0',
    transition: 'opacity 0.15s',
    willChange: 'transform, opacity',
    padding: '7px 10px 8px',
    background: '#04090bf0',
    border: `1px solid ${TOM}40`,
    borderRadius: '7px',
    font: '400 11px/1.3 var(--mono)',
    color: 'var(--ink-2)',
  });
  const valor = document.createElement('span');
  Object.assign(valor.style, {
    display: 'block',
    fontFamily: "'Archivo', system-ui, sans-serif",
    fontStretch: '112%',
    fontWeight: '700',
    fontSize: '15px',
    lineHeight: '1.2',
    letterSpacing: '0.04em',
    color: TOM,
  });
  const texto = document.createElement('span');
  elemento.append(valor, texto);
  camada.appendChild(elemento);
  return { camada, elemento, valor, texto, largura: 0, altura: 0, opacidade: '0', transformacao: '' };
}

function mostrarDica(dica: Dica, esquerda: number, topo: number, visivel: boolean): void {
  const opacidade = visivel ? '1' : '0';
  if (opacidade !== dica.opacidade) {
    dica.opacidade = opacidade;
    dica.elemento.style.opacity = opacidade;
  }
  if (!visivel) return;
  const transformacao = `translate(${esquerda.toFixed(1)}px, ${topo.toFixed(1)}px)`;
  if (transformacao !== dica.transformacao) {
    dica.transformacao = transformacao;
    dica.elemento.style.transform = transformacao;
  }
}

function criarMarcas(
  camada: HTMLElement,
  dias: readonly DiaDeContribuicao[],
  disposicao: Disposicao,
  idioma: Idioma,
): Marca[] {
  const marcas: Marca[] = [];
  const frente = BASE_Y - 0.12;
  for (const { indice, rotulo } of rotulosDeMes(dias, idioma)) {
    const elemento = criarRotulo(camada, rotulo, 'marco', [0, 0], COR_DOS_MESES);
    elemento.elemento.style.textTransform = 'uppercase';
    const ponto: Vetor = [(disposicao.xs[indice] ?? 0) - 0.12, frente, disposicao.z1 + 0.3];
    marcas.push({ rotulo: elemento, desktop: ponto, celular: ponto, aDireita: false, espelho: null, dia: -1 });
  }
  const pico = recorde(dias);
  const indiceDoPico = dias.indexOf(pico);
  const partes = partesDoDia(pico, idioma);
  const xDoPico = disposicao.xs[indiceDoPico] ?? 0;
  const yDoPico = BASE_Y + (disposicao.alturas[indiceDoPico] ?? 0) + 0.75;
  const zDoPico = disposicao.zs[indiceDoPico] ?? 0;
  const topoDoPico: Vetor = [xDoPico - 0.35, yDoPico, zDoPico];
  marcas.push({
    rotulo: criarAncora(camada, partes.valor, partes.texto, TOM, [0, 0]),
    desktop: topoDoPico,
    celular: topoDoPico,
    aDireita: false,
    espelho: [xDoPico + 0.35, yDoPico, zDoPico],
    dia: indiceDoPico,
  });
  const ultimoDia = dias[dias.length - 1];
  const textoDoFim = ultimoDia ? rotuloDoUltimoDia(ultimoDia, idioma, new Date()) : idioma === 'en' ? 'today' : 'hoje';
  const hoje = criarRotulo(camada, textoDoFim, 'marco', [0, 0], TOM);
  hoje.elemento.style.textTransform = 'uppercase';
  const ultimo = disposicao.xs[disposicao.total - 1] ?? 0;
  marcas.push({
    rotulo: hoje,
    desktop: [ultimo - 0.12, frente, disposicao.z1 + 0.75],
    celular: [ultimo + 0.15, frente, disposicao.z1 + 1.25],
    aDireita: true,
    espelho: null,
    dia: -1,
  });
  return marcas;
}

/**
 * Põe nos textos da seção (a contagem de dias e a frase de leitor de tela) os mesmos dados do gráfico: o build os
 * escreveu com a cópia; aqui entram os dados vivos, na mesma lista e janela das colunas.
 */
function atualizarTextos(dias: readonly DiaDeContribuicao[], idioma: Idioma): void {
  const contagem = document.querySelector('#numeros [data-dias-do-grafico]');
  if (contagem) contagem.textContent = numeroCurto(diasComContribuicao(dias), idioma);
  const resumo = document.querySelector<HTMLElement>('#numeros [data-resumo-do-grafico]');
  const modelo = resumo?.dataset.modelo;
  if (resumo && modelo) resumo.textContent = resumoDoGrafico(dias, idioma, modelo);
}

/** Camada das marcas (com a origem dos dados em `data-origem`), marcas e dica; se algo falhar, remove as camadas. */
function montarRotulos(
  dias: readonly DiaDeContribuicao[],
  disposicao: Disposicao,
  idioma: Idioma,
  origem: string,
): { camada: HTMLDivElement; marcas: Marca[]; dica: Dica } {
  const camada = criarCamadaDeRotulos();
  let dica: Dica | null = null;
  try {
    camada.dataset.origem = origem;
    const marcas = criarMarcas(camada, dias, disposicao, idioma);
    dica = criarDica();
    return { camada, marcas, dica };
  } catch (erro) {
    camada.remove();
    dica?.camada.remove();
    throw erro;
  }
}

/**
 * Números: o último ano de contribuições do GitHub, uma coluna sólida por dia (semana em x, dia da semana em z),
 * sobre um pedestal com divisórias e rótulos de mês, o recorde e "hoje" (a última data do JSON). As colunas sobem
 * em sequência pelo peso do capítulo (degrau de 0,82 a 0,99); as partículas pousam nelas antes (forma registrada) e
 * apagam. Os dados vêm do JSON do perfil, com a cópia do build como reserva (asset do build, baixado só quando o
 * remoto falha: fora do JS do capítulo). Com as colunas de pé, o mouse parado
 * sobre uma (ou um toque curto, no celular) mostra o valor do dia numa dica HTML `aria-hidden`; os ouvintes são
 * passivos na janela e nunca cancelam o evento, então a rolagem por toque segue intacta.
 */
export const capitulo: Capitulo = {
  id: 'numeros',
  async montar(palco: Palco): Promise<CenaDoCapitulo> {
    const lido = await carregarContribuicoes(
      (url, opcoes) => fetch(url, opcoes),
      async () => (await fetch(urlDaCopia, { signal: AbortSignal.timeout(PRAZO_DA_BUSCA_MS) })).json(),
    );
    if (!lido) throw new Error('3D numeros: nem o JSON remoto nem a cópia do build trouxeram dias válidos.');
    const { dias, origem } = lido;
    const idioma: Idioma = document.documentElement.lang.startsWith('en') ? 'en' : 'pt';
    atualizarTextos(dias, idioma);
    const pico = recorde(dias);
    const disposicao = dispor(dias, pico.n);
    const rotulosDosMeses = rotulosDeMes(dias, idioma);

    const grupo = new THREE.Group();
    grupo.visible = false;
    const u = {
      solido: { value: 0 },
      realce: { value: -1 },
      opacidade: { value: 0 },
    };
    const geometria = geometriaDasColunas(disposicao);
    const materialDasColunas = new THREE.ShaderMaterial({
      uniforms: {
        uSolido: u.solido,
        uRealce: u.realce,
        uC0: { value: new THREE.Color('#103a34') },
        uC1: { value: new THREE.Color('#4fd6b6') },
        uC2: { value: new THREE.Color('#ffe3a0') },
        uZero: { value: new THREE.Color('#132526') },
        ...palco.veu,
      },
      vertexShader: VERTICE_DAS_COLUNAS,
      fragmentShader: FRAGMENTO_DAS_COLUNAS,
    });
    const colunas = new THREE.InstancedMesh(geometria, materialDasColunas, disposicao.total);
    const matriz = new THREE.Matrix4();
    for (let d = 0; d < disposicao.total; d++) {
      matriz.makeScale(LADO, disposicao.alturas[d] ?? ALTURA_DO_ZERO, LADO);
      matriz.setPosition(disposicao.xs[d] ?? 0, BASE_Y, disposicao.zs[d] ?? 0);
      colunas.setMatrixAt(d, matriz);
    }
    const geometriaDoPedestal = new THREE.BoxGeometry(disposicao.x1 - disposicao.x0, 0.1, disposicao.z1 - disposicao.z0);
    const materialDoPedestal = new THREE.ShaderMaterial({
      uniforms: { uSolido: u.solido, uCor: { value: new THREE.Color('#0e1b1a') }, ...palco.veu },
      vertexShader: VERTICE_DO_PEDESTAL,
      fragmentShader: FRAGMENTO_DO_PEDESTAL,
    });
    const pedestal = new THREE.Mesh(geometriaDoPedestal, materialDoPedestal);
    pedestal.position.set((disposicao.x0 + disposicao.x1) / 2, BASE_Y - 0.05, 0);
    const divisorias = geometriaDasDivisorias(
      disposicao,
      rotulosDosMeses.flatMap(({ indice }) => (indice > 0 ? [indice] : [])),
    );
    const materialDasDivisorias = new THREE.ShaderMaterial({
      uniforms: { uCor: { value: new THREE.Color('#3d6a62') }, uOpacidade: u.opacidade, ...palco.veu },
      vertexShader: VERTICE_DA_LINHA,
      fragmentShader: FRAGMENTO_DA_LINHA,
      transparent: true,
      depthWrite: false,
    });
    for (const objeto of [pedestal, colunas, new THREE.LineSegments(divisorias, materialDasDivisorias)]) {
      objeto.frustumCulled = false;
      grupo.add(objeto);
    }
    const liberar = () => {
      for (const g of [geometria, geometriaDoPedestal, divisorias]) g.dispose();
      for (const m of [materialDasColunas, materialDoPedestal, materialDasDivisorias]) m.dispose();
      colunas.dispose();
    };

    let rotulos: { camada: HTMLDivElement; marcas: Marca[]; dica: Dica };
    palco.cena.add(grupo);
    try {
      await precompilar(palco, grupo);
      rotulos = montarRotulos(dias, disposicao, idioma, origem);
    } catch (erro) {
      palco.cena.remove(grupo);
      liberar();
      throw erro;
    }
    const { camada, marcas, dica } = rotulos;

    const nebulosa = nebulosaMontada();
    if (nebulosa) {
      try {
        const forma = gerarFormaDasColunas(nebulosa.total, dias, disposicao);
        nebulosa.registrarForma('numeros', forma.posicoes, forma.cores);
      } catch (erro) {
        console.warn(
          '3D numeros: a forma das colunas não entrou na nebulosa; o sólido segue sem ela.',
          erro instanceof Error ? erro.message : String(erro),
        );
      }
    }

    const ponteiro = { x: 0, y: 0, mouse: false, livre: false };
    const toque = { x: 0, y: 0, inicio: -1, pendente: false };
    const alvoLivre = (alvo: EventTarget | null) => !(alvo instanceof Element && alvo.closest(OBSTACULOS));
    const aoMover = (evento: PointerEvent) => {
      if (evento.pointerType !== 'mouse') return;
      ponteiro.x = evento.clientX;
      ponteiro.y = evento.clientY;
      ponteiro.mouse = true;
      ponteiro.livre = evento.buttons === 0 && alvoLivre(evento.target);
    };
    const aoSairDaJanela = (evento: PointerEvent) => {
      if (evento.pointerType === 'mouse' && evento.relatedTarget === null) ponteiro.livre = false;
    };
    const aoTocar = (evento: PointerEvent) => {
      if (evento.pointerType === 'mouse') return;
      toque.x = evento.clientX;
      toque.y = evento.clientY;
      toque.inicio = evento.timeStamp;
    };
    const aoSoltar = (evento: PointerEvent) => {
      if (evento.pointerType === 'mouse' || toque.inicio < 0) return;
      const curto =
        evento.timeStamp - toque.inicio < TOQUE_MS && Math.hypot(evento.clientX - toque.x, evento.clientY - toque.y) < TOQUE_PX;
      toque.inicio = -1;
      if (!curto) return;
      ponteiro.mouse = false;
      ponteiro.livre = false;
      toque.pendente = alvoLivre(evento.target);
      if (!toque.pendente) diaDoToque = -1;
    };
    const aoCancelar = () => {
      toque.inicio = -1;
    };
    const opcoes: AddEventListenerOptions = { passive: true };
    window.addEventListener('pointermove', aoMover, opcoes);
    window.addEventListener('pointerout', aoSairDaJanela, opcoes);
    window.addEventListener('pointerdown', aoTocar, opcoes);
    window.addEventListener('pointerup', aoSoltar, opcoes);
    window.addEventListener('pointercancel', aoCancelar, opcoes);

    const descartar = () => {
      window.removeEventListener('pointermove', aoMover);
      window.removeEventListener('pointerout', aoSairDaJanela);
      window.removeEventListener('pointerdown', aoTocar);
      window.removeEventListener('pointerup', aoSoltar);
      window.removeEventListener('pointercancel', aoCancelar);
      palco.cena.remove(grupo);
      liberar();
      camada.remove();
      dica.camada.remove();
    };

    const raio = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const inversa = new THREE.Matrix4();
    const meio = PASSO / 2;

    /** Dia cuja célula (a coluna inteira da grade) o raio do ponto (x, y) da janela cruza primeiro; -1 se nenhum. */
    const diaSob = (x: number, y: number, camera: THREE.Camera): number => {
      ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raio.setFromCamera(ndc, camera);
      inversa.copy(matrizDaParalaxe).invert();
      raio.ray.applyMatrix4(inversa);
      const o = raio.ray.origin;
      const v = raio.ray.direction;
      let melhor = -1;
      let menor = Infinity;
      for (let d = 0; d < disposicao.total; d++) {
        const cx = disposicao.xs[d] ?? 0;
        const cz = disposicao.zs[d] ?? 0;
        const topo = BASE_Y + Math.max(disposicao.alturas[d] ?? 0, ALTURA_MINIMA_DO_ALVO);
        let entrada = -Infinity;
        let saida = Infinity;
        for (let eixo = 0; eixo < 3; eixo++) {
          const origem = eixo === 0 ? o.x : eixo === 1 ? o.y : o.z;
          const direcao = eixo === 0 ? v.x : eixo === 1 ? v.y : v.z;
          const minimo = eixo === 0 ? cx - meio : eixo === 1 ? BASE_Y : cz - meio;
          const maximo = eixo === 0 ? cx + meio : eixo === 1 ? topo : cz + meio;
          if (Math.abs(direcao) < 1e-9) {
            if (origem < minimo || origem > maximo) {
              entrada = Infinity;
              break;
            }
            continue;
          }
          const t1 = (minimo - origem) / direcao;
          const t2 = (maximo - origem) / direcao;
          entrada = Math.max(entrada, Math.min(t1, t2));
          saida = Math.min(saida, Math.max(t1, t2));
        }
        if (entrada <= saida && saida > 0 && entrada < menor) {
          menor = entrada;
          melhor = d;
        }
      }
      return melhor;
    };

    const dentroDoTexto = (x: number, y: number) => {
      for (const r of texto) if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return true;
      return false;
    };

    const secao = document.getElementById('numeros');
    const cabecalho = document.querySelector('body > header');
    const barra: CaixaNaTela = { left: 0, top: 0, right: 0, bottom: 0 };
    const painel: CaixaNaTela = { left: 0, top: 0, right: 0, bottom: 0 };
    let chaveDaBarra = '';
    const tela = { x: 0, y: 0, ok: false };
    const base = { x: 0, y: 0, ok: false };
    const texto: CaixaNaTela[] = [];
    const janela = { largura: 0, altura: 0 };
    const pontoDaDica: Vetor = [0, 0, 0];
    const noDesktop: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };
    const noCelular: VisaoDaCamera = { posicao: new THREE.Vector3(), alvo: new THREE.Vector3() };
    let pesoAtual = 0;
    let solidoAtual = 0;
    let marcasAcesas = false;
    let fracaoDoQuadro = 0;
    let fracaoSuave = 0;
    let diaRealcado = -1;
    let diaDoToque = -1;

    /**
     * Obstáculos dos rótulos e da dica. No desktop, o texto da seção e as caixas de leitura. No celular, o painel
     * (topo vivo, do estado dos painéis: a cache de `retangulosDoTexto` é por rolagem e pegaria o painel de um quadro
     * antes) e a barra do topo; os dois ficam por cima da camada.
     */
    const medirTexto = (celular: boolean) => {
      texto.length = 0;
      if (!celular || !estadoDosPaineis.ligado) {
        for (const r of retangulosDoTexto(secao)) texto.push(r);
        for (const c of caixasDeLeitura()) texto.push(c);
        return;
      }
      let ocupado = 0;
      for (let k = 0; k < estadoDosPaineis.visibilidades.length; k++) {
        ocupado = Math.max(ocupado, (estadoDosPaineis.visibilidades[k] ?? 0) * (estadoDosPaineis.alturas[k] ?? 0));
      }
      if (ocupado > 0.5) {
        painel.right = window.innerWidth;
        painel.top = window.innerHeight - ocupado;
        painel.bottom = window.innerHeight;
        texto.push(painel);
      }
      if (cabecalho instanceof HTMLElement) {
        const chave = `${window.innerWidth}|${window.innerHeight}|${document.documentElement.dataset.painel}`;
        if (chave !== chaveDaBarra) {
          chaveDaBarra = chave;
          barra.right = window.innerWidth;
          barra.bottom = getComputedStyle(cabecalho).position === 'fixed' ? cabecalho.getBoundingClientRect().bottom : 0;
        }
        if (barra.bottom > 0) texto.push(barra);
      }
    };

    const realcar = (dia: number) => {
      if (dia === diaRealcado) return;
      diaRealcado = dia;
      u.realce.value = dia;
      const escolhido = dias[dia];
      if (!escolhido) return;
      const partes = partesDoDia(escolhido, idioma);
      dica.valor.textContent = partes.valor;
      dica.texto.textContent = partes.texto;
      dica.largura = dica.elemento.offsetWidth;
      dica.altura = dica.elemento.offsetHeight;
    };

    /**
     * Acima da coluna; se bater no texto ou na janela, abaixo da base; se também bater, no desktop fica acima mesmo,
     * por cima do texto (a camada da dica está acima dele); no celular some, para nunca cobrir o painel.
     */
    const posicionarDica = (camera: THREE.Camera, celular: boolean) => {
      if (diaRealcado < 0 || dica.largura === 0) {
        mostrarDica(dica, 0, 0, false);
        return;
      }
      const d = diaRealcado;
      pontoDaDica[0] = disposicao.xs[d] ?? 0;
      pontoDaDica[1] = BASE_Y + (disposicao.alturas[d] ?? 0) + 0.22;
      pontoDaDica[2] = disposicao.zs[d] ?? 0;
      projetar(pontoDaDica, camera, tela, matrizDaParalaxe);
      pontoDaDica[1] = BASE_Y - 0.1;
      pontoDaDica[2] = (disposicao.zs[d] ?? 0) + meio;
      projetar(pontoDaDica, camera, base, matrizDaParalaxe);
      const limite = janela.largura - dica.largura - 4;
      const esquerda = Math.min(Math.max(tela.x - dica.largura / 2, 4), Math.max(4, limite));
      const acima = tela.y - dica.altura - 6;
      const abaixo = base.y + 10;
      if (tela.ok && decidirRotulo(esquerda, acima, dica.largura, dica.altura, 1, texto, janela) !== '0') {
        mostrarDica(dica, esquerda, acima, true);
      } else if (base.ok && decidirRotulo(esquerda, abaixo, dica.largura, dica.altura, 1, texto, janela) !== '0') {
        mostrarDica(dica, esquerda, abaixo, true);
      } else if (!celular && tela.ok) {
        mostrarDica(dica, esquerda, Math.min(Math.max(acima, 4), janela.altura - dica.altura - 4), true);
      } else mostrarDica(dica, 0, 0, false);
    };

    return {
      solida: true,
      camera(fracao) {
        const f = fracao === fracaoDoQuadro ? fracaoSuave : fracao;
        if (palco.celular) {
          noCelular.posicao.set(-10.2 + 13.4 * f, 3.4, 6.6);
          noCelular.alvo.set(-5.6 + 13.4 * f, 0.7, 0);
          return noCelular;
        }
        noDesktop.alvo.set(-0.5 + f, 0.2, 0);
        noDesktop.posicao.set(-1.6 + 3.2 * f, 5.4, 12.4);
        const recuo = Math.max(1, ASPECTO_DE_REFERENCIA / palco.camera.aspect);
        if (recuo > 1) noDesktop.posicao.sub(noDesktop.alvo).multiplyScalar(recuo).add(noDesktop.alvo);
        return noDesktop;
      },
      atualizar(peso, _tempo, dt, quadro) {
        const k = quadro.ids.indexOf('numeros');
        fracaoDoQuadro = k === quadro.indice ? quadro.fracao : k < quadro.indice ? 1 : 0;
        fracaoSuave = peso > 0 && pesoAtual > 0 ? suavizar(fracaoSuave, fracaoDoQuadro, dt) : fracaoDoQuadro;
        pesoAtual = peso;
        solidoAtual = suavizarDegrau(0.82, 0.99, peso);
        grupo.visible = solidoAtual > 0.001;
        grupo.rotation.copy(rotacaoDaParalaxe);
        if (!grupo.visible) return;
        u.solido.value = solidoAtual;
        u.opacidade.value = solidoAtual * 0.9;
      },
      aposCamera(palcoAtual) {
        const opacidade = suavizarDegrau(0.55, 0.95, pesoAtual) * suavizarDegrau(0.45, 0.95, solidoAtual);
        const responde = solidoAtual > SOLIDEZ_DA_DICA;
        if (opacidade <= 0 && !marcasAcesas && diaRealcado < 0 && !responde) return;
        janela.largura = window.innerWidth;
        janela.altura = window.innerHeight;
        if (opacidade > 0 || responde) medirTexto(palcoAtual.celular);
        else texto.length = 0;
        let dia = -1;
        if (responde) {
          if (toque.pendente) {
            toque.pendente = false;
            diaDoToque = dentroDoTexto(toque.x, toque.y) ? -1 : diaSob(toque.x, toque.y, palcoAtual.camera);
          }
          if (ponteiro.mouse) {
            dia = ponteiro.livre && !dentroDoTexto(ponteiro.x, ponteiro.y) ? diaSob(ponteiro.x, ponteiro.y, palcoAtual.camera) : -1;
          } else dia = diaDoToque;
        } else {
          diaDoToque = -1;
          toque.pendente = false;
        }
        marcasAcesas = false;
        for (const marca of marcas) {
          const rotulo = marca.rotulo;
          if (rotulo.largura === 0 && opacidade > 0) {
            rotulo.largura = rotulo.elemento.offsetWidth;
            rotulo.altura = rotulo.elemento.offsetHeight;
          }
          projetar(palcoAtual.celular ? marca.celular : marca.desktop, palcoAtual.camera, tela, matrizDaParalaxe);
          let x = marca.aDireita && palcoAtual.celular ? tela.x - rotulo.largura : tela.x;
          if (marca.espelho && opacidade > 0 && decidirRotulo(x, tela.y, rotulo.largura, rotulo.altura, opacidade, texto, janela) === '0') {
            projetar(marca.espelho, palcoAtual.camera, tela, matrizDaParalaxe);
            x = tela.x - rotulo.largura;
          }
          posicionar(rotulo, x, tela.y, tela.ok && (marca.dia < 0 || marca.dia !== dia) ? opacidade : 0, texto);
          if (rotulo.opacidade !== '0') marcasAcesas = true;
        }
        realcar(dia);
        posicionarDica(palcoAtual.camera, palcoAtual.celular);
      },
      descartar,
    };
  },
};
