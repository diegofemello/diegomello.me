import { ALTURA_DO_CABO, ARQ, blocoNoEspaco, type BlocoNoEspaco, LIG } from '../../dados/arquitetura-bit';
import { CORES_DAS_FAMILIAS, LIGACOES, NOS, type No } from '../../dados/constelacao';
import { comprimentoDoComponente, type NivelDoAtomic, pontoDoComponente } from './componentes';

export type Vetor = [number, number, number];
export type Aleatorio = () => number;

/** Semente do protótipo aprovado: com ela o layout da constelação sai idêntico ao dele. */
export const SEMENTE = 20261217;

/**
 * Grade dos 137 componentes: linhas de 14, em três faixas (átomos, moléculas, organismos) que fecham em linha cheia;
 * `moleculas` e `organismos` são a primeira célula de cada uma, e `vao` o respiro entre faixas, onde vai o rótulo.
 */
export const FIRJAN = { celulas: 137, colunas: 14, espaco: 0.56, vao: 0.46, moleculas: 42, organismos: 98 } as const;

/** Comprimento do eixo da trajetória (do primeiro ao último ano), centrado na origem. */
export const EIXO_DA_TRAJETORIA = 16.8;

/** Segundos da chegada das partículas (de longe até a forma), a partir do primeiro quadro do palco. */
export const DURACAO_DA_CHEGADA = 3.4;

/** Comprimento do fluxo do harness no desktop: as partículas correm de -9 a 9 em x. */
export const FLUXO_DO_HARNESS = 9;

const MODULO = Math.pow(2, 31) - 1;

/** Park–Miller determinístico (o do protótipo); semente 0 vira 1. */
export function criarAleatorio(semente: number): Aleatorio {
  let estado = Math.abs(Math.floor(semente)) % MODULO || 1;
  return () => {
    estado = (estado * 16807) % MODULO;
    return estado / MODULO;
  };
}

export function gauss(rnd: Aleatorio): number {
  let u = 0;
  let v = 0;
  while (!u) u = rnd();
  while (!v) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v);
}

const gauss3 = (rnd: Aleatorio, escala: number): Vetor => [gauss(rnd) * escala, gauss(rnd) * escala, gauss(rnd) * escala];

const decodificar = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** Cor hexadecimal sRGB em RGB linear (o espaço de trabalho do three). */
export function corLinear(hex: string): Vetor {
  const n = parseInt(hex.slice(1), 16);
  return [decodificar(((n >> 16) & 255) / 255), decodificar(((n >> 8) & 255) / 255), decodificar((n & 255) / 255)];
}

function paraHsl([r, g, b]: Vetor): Vetor {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function deHsl(h: number, s: number, l: number): Vetor {
  const matiz = ((h % 1) + 1) % 1;
  const sat = Math.min(Math.max(s, 0), 1);
  const luz = Math.min(Math.max(l, 0), 1);
  if (sat === 0) return [luz, luz, luz];
  const m2 = luz <= 0.5 ? luz * (1 + sat) : luz + sat - luz * sat;
  const m1 = 2 * luz - m2;
  const canal = (t0: number) => {
    const t = t0 < 0 ? t0 + 1 : t0 > 1 ? t0 - 1 : t0;
    if (t < 1 / 6) return m1 + (m2 - m1) * 6 * t;
    if (t < 1 / 2) return m2;
    if (t < 2 / 3) return m1 + (m2 - m1) * 6 * (2 / 3 - t);
    return m1;
  };
  return [canal(matiz + 1 / 3), canal(matiz), canal(matiz - 1 / 3)];
}

const deslocarHsl = (cor: Vetor, dh: number, dl: number): Vetor => {
  const [h, s, l] = paraHsl(cor);
  return deHsl(h + dh, s, l + dl);
};

/** Nós da constelação (sem os anos), na ordem de `NOS`. */
export const NOS_DA_CONSTELACAO: readonly No[] = NOS.filter((no) => no.tipo !== 'ano');

const indiceDoNo = new Map(NOS_DA_CONSTELACAO.map((no, i) => [no.id, i]));

/** Ligações entre nós da constelação, como pares de índices em `NOS_DA_CONSTELACAO`. */
export const PARES: readonly (readonly [number, number])[] = LIGACOES.flatMap(([a, b]) => {
  const i = indiceDoNo.get(a);
  const j = indiceDoNo.get(b);
  return i === undefined || j === undefined ? [] : [[i, j] as const];
});

export const GRAUS: readonly number[] = NOS_DA_CONSTELACAO.map((_, i) =>
  PARES.reduce((soma, [a, b]) => soma + (a === i ? 1 : 0) + (b === i ? 1 : 0), 0),
);

const ANCORAS: Readonly<Record<string, Vetor>> = {
  bit: [-3.4, -1.1, 0.9],
  firjan: [3.3, 0.7, -0.7],
  'harness-claude': [-0.4, 3.3, -2.4],
};
const RAIO_DA_CONSTELACAO = 5.8;
/**
 * Distância máxima (unidades do layout) de uma folha ao único vizinho dela: sem isso a cauda do AZ-900 desce até
 * o texto da abertura. Só encurta a ligação; os dados do grafo não mudam.
 */
const ALCANCE_DA_FOLHA: Readonly<Record<string, number>> = { 'az-900': 1.5 };

let layoutEmCache: Vetor[] | null = null;

/**
 * Posição de cada nó de `NOS_DA_CONSTELACAO`: repulsão entre todos, molas nas ligações e os 3 projetos
 * ancorados; centrada e com raio 5,8. Determinística e memorizada.
 */
export function layoutDaConstelacao(): readonly Vetor[] {
  if (layoutEmCache) return layoutEmCache;
  const rnd = criarAleatorio(SEMENTE);
  const nos = NOS_DA_CONSTELACAO;
  const p: Vetor[] = nos.map(() => [gauss(rnd) * 2, gauss(rnd) * 2, gauss(rnd) * 2]);
  nos.forEach((no, i) => {
    const ancora = ANCORAS[no.id];
    if (ancora) p[i] = [...ancora];
  });
  const massa = nos.map((no) => (no.porte === 3 ? 4 : no.porte === 2 ? 2.4 : 1));
  const forca: Vetor[] = nos.map(() => [0, 0, 0]);
  const empurrar = (i: number, d: Vetor, intensidade: number, sinal: number) => {
    const f = forca[i];
    const m = massa[i] ?? 1;
    if (f) for (let e = 0; e < 3; e++) f[e] = (f[e] ?? 0) + (sinal * (d[e] ?? 0) * intensidade) / m;
  };
  const no = (i: number): Vetor => p[i] ?? [0, 0, 0];
  for (let passo = 0; passo < 600; passo++) {
    for (const f of forca) f.fill(0);
    for (let i = 0; i < nos.length; i++) {
      for (let j = i + 1; j < nos.length; j++) {
        const [ax, ay, az] = no(i);
        const [bx, by, bz] = no(j);
        const d: Vetor = [ax - bx, ay - by, az - bz];
        const quadrado = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
        const comprimento = Math.sqrt(quadrado) || 1;
        const intensidade = (0.55 * (massa[i] ?? 1) * (massa[j] ?? 1)) / Math.max(quadrado, 0.04);
        const unit: Vetor = [d[0] / comprimento, d[1] / comprimento, d[2] / comprimento];
        empurrar(i, unit, intensidade, 1);
        empurrar(j, unit, intensidade, -1);
      }
    }
    for (const [a, b] of PARES) {
      const [ax, ay, az] = no(a);
      const [bx, by, bz] = no(b);
      const d: Vetor = [bx - ax, by - ay, bz - az];
      const comprimento = Math.sqrt(d[0] ** 2 + d[1] ** 2 + d[2] ** 2) || 1;
      const repouso = (nos[a]?.porte ?? 1) >= 2 && (nos[b]?.porte ?? 1) >= 2 ? 4.2 : 1.7;
      const intensidade = (comprimento - repouso) * 0.09;
      const unit: Vetor = [d[0] / comprimento, d[1] / comprimento, d[2] / comprimento];
      empurrar(a, unit, intensidade, 1);
      empurrar(b, unit, intensidade, -1);
    }
    nos.forEach((item, i) => {
      const ancora = ANCORAS[item.id];
      const f = forca[i];
      const atual = no(i);
      if (!f) return;
      if (ancora) for (let e = 0; e < 3; e++) f[e] = (f[e] ?? 0) + ((ancora[e] ?? 0) - (atual[e] ?? 0)) * 0.12;
      for (let e = 0; e < 3; e++) f[e] = (f[e] ?? 0) - (atual[e] ?? 0) * 0.015;
      const modulo = Math.hypot(f[0], f[1], f[2]);
      const escala = modulo > 0.25 ? 0.25 / modulo : 1;
      p[i] = [atual[0] + f[0] * escala, atual[1] + f[1] * escala, atual[2] + f[2] * escala];
    });
  }
  const centro = p.reduce<Vetor>((s, v) => [s[0] + v[0] / p.length, s[1] + v[1] / p.length, s[2] + v[2] / p.length], [0, 0, 0]);
  const centrados = p.map<Vetor>((v) => [v[0] - centro[0], v[1] - centro[1], v[2] - centro[2]]);
  const raio = Math.max(...centrados.map((v) => Math.hypot(v[0], v[1], v[2]))) || 1;
  const escalados = centrados.map<Vetor>((v) => [
    (v[0] * RAIO_DA_CONSTELACAO) / raio,
    (v[1] * RAIO_DA_CONSTELACAO) / raio,
    (v[2] * RAIO_DA_CONSTELACAO) / raio,
  ]);
  for (const [id, alcance] of Object.entries(ALCANCE_DA_FOLHA)) {
    const i = nos.findIndex((item) => item.id === id);
    const vizinho = PARES.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : []))[0];
    const de = escalados[i];
    const para = vizinho === undefined ? undefined : escalados[vizinho];
    if (!de || !para) continue;
    const d: Vetor = [de[0] - para[0], de[1] - para[1], de[2] - para[2]];
    const comprimento = Math.hypot(d[0], d[1], d[2]);
    if (comprimento <= alcance) continue;
    escalados[i] = [para[0] + (d[0] * alcance) / comprimento, para[1] + (d[1] * alcance) / comprimento, para[2] + (d[2] * alcance) / comprimento];
  }
  layoutEmCache = escalados;
  return layoutEmCache;
}

const pesoDoNo = (no: No, grau: number) => (no.porte === 3 ? 1100 : no.porte === 2 ? 520 : 70 + grau * 14);
const PESO_DA_LIGACAO = 34;

/** Partículas da nebulosa como no protótipo: 1 no desktop, 0,6 no celular. */
export function particulasPadrao(celular: boolean): number {
  const nos = NOS_DA_CONSTELACAO.reduce((soma, no, i) => soma + pesoDoNo(no, GRAUS[i] ?? 0), 0);
  return Math.round((nos + PARES.length * PESO_DA_LIGACAO) * (celular ? 0.6 : 1));
}

export interface FormaColorida {
  posicoes: Float32Array;
  cores: Float32Array;
  tamanhos: Float32Array;
}

function embaralhar(rnd: Aleatorio, forma: FormaColorida): FormaColorida {
  const n = forma.tamanhos.length;
  const ordem = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = ordem[i] ?? i;
    ordem[i] = ordem[j] ?? j;
    ordem[j] = t;
  }
  const saida: FormaColorida = {
    posicoes: new Float32Array(n * 3),
    cores: new Float32Array(n * 3),
    tamanhos: new Float32Array(n),
  };
  ordem.forEach((origem, destino) => {
    saida.posicoes.set(forma.posicoes.subarray(origem * 3, origem * 3 + 3), destino * 3);
    saida.cores.set(forma.cores.subarray(origem * 3, origem * 3 + 3), destino * 3);
    saida.tamanhos[destino] = forma.tamanhos[origem] ?? 1;
  });
  return saida;
}

/**
 * Constelação: as partículas se repartem entre nós (nuvem gaussiana, projetos maiores) e ligações (fio entre
 * os dois nós), na proporção do protótipo; cor da família com leve variação; ordem embaralhada.
 */
export function gerarAbertura(n: number, semente: number): FormaColorida {
  const rnd = criarAleatorio(semente);
  const layout = layoutDaConstelacao();
  const nos = NOS_DA_CONSTELACAO;
  const itens = [
    ...nos.map((no, i) => ({ peso: pesoDoNo(no, GRAUS[i] ?? 0), no: i, par: null })),
    ...PARES.map((par) => ({ peso: PESO_DA_LIGACAO, no: -1, par })),
  ];
  const total = itens.reduce((soma, item) => soma + item.peso, 0);
  const forma: FormaColorida = { posicoes: new Float32Array(n * 3), cores: new Float32Array(n * 3), tamanhos: new Float32Array(n) };
  const cores = nos.map((no) => corLinear(CORES_DAS_FAMILIAS[no.familia]));
  let k = 0;
  let acumulado = 0;
  for (const item of itens) {
    const ate = Math.round(((acumulado + item.peso) * n) / total);
    acumulado += item.peso;
    for (; k < ate; k++) {
      let posicao: Vetor;
      let cor: Vetor;
      if (item.par) {
        const [a, b] = item.par;
        const pa = layout[a] ?? [0, 0, 0];
        const pb = layout[b] ?? [0, 0, 0];
        const ca = cores[a] ?? [1, 1, 1];
        const cb = cores[b] ?? [1, 1, 1];
        const t = rnd();
        const ruido = gauss3(rnd, 0.07 + 0.05 * Math.sin(t * 3.14));
        posicao = [pa[0] + (pb[0] - pa[0]) * t + ruido[0], pa[1] + (pb[1] - pa[1]) * t + ruido[1], pa[2] + (pb[2] - pa[2]) * t + ruido[2]];
        const brilho = 0.22 + rnd() * 0.3;
        cor = [(ca[0] + (cb[0] - ca[0]) * t) * brilho, (ca[1] + (cb[1] - ca[1]) * t) * brilho, (ca[2] + (cb[2] - ca[2]) * t) * brilho];
        forma.tamanhos[k] = 0.45 + rnd() * 1.1;
      } else {
        const no = nos[item.no];
        const centro = layout[item.no] ?? [0, 0, 0];
        const grau = GRAUS[item.no] ?? 0;
        const raio = no?.porte === 3 ? 0.95 : no?.porte === 2 ? 0.62 : 0.26 + grau * 0.012;
        const direcao = gauss3(rnd, 1);
        const alcance = raio * (0.35 + 0.65 * rnd());
        posicao = [centro[0] + direcao[0] * alcance, centro[1] + direcao[1] * alcance, centro[2] + direcao[2] * alcance];
        const variada = deslocarHsl(cores[item.no] ?? [1, 1, 1], (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.12);
        const brilho = 0.28 + rnd() * 0.5;
        cor = [variada[0] * brilho, variada[1] * brilho, variada[2] * brilho];
        forma.tamanhos[k] = 0.5 + Math.pow(rnd(), 3) * 2.4;
      }
      forma.posicoes.set(posicao, k * 3);
      forma.cores.set(cor, k * 3);
    }
  }
  return embaralhar(rnd, forma);
}

export function formaAbertura(n: number, semente: number): Float32Array {
  return gerarAbertura(n, semente).posicoes;
}

/**
 * Parede de hooks. `classes`: 2 = tijolo da parede (x perto de 0); 1 = barrada (para antes da parede);
 * 0 = passa. Nas classes 0 e 1, `x` é a fase do fluxo em t = 0, de -9 a 9.
 */
export function gerarHarness(n: number, semente: number): { posicoes: Float32Array; classes: Float32Array } {
  const rnd = criarAleatorio(semente);
  const posicoes = new Float32Array(n * 3);
  const classes = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const sorteio = rnd();
    if (sorteio < 0.14) {
      const y = Math.round(((rnd() - 0.5) * 5.2) / 0.32) * 0.32 + (rnd() - 0.5) * 0.03;
      const z = Math.round(((rnd() - 0.5) * 2.4) / 0.32) * 0.32 + (rnd() - 0.5) * 0.03;
      posicoes.set([(rnd() - 0.5) * 0.04, y, z], k * 3);
      classes[k] = 2;
    } else {
      const fase = rnd();
      posicoes.set([-FLUXO_DO_HARNESS + 2 * FLUXO_DO_HARNESS * fase, gauss(rnd) * 1.05, gauss(rnd) * 0.55], k * 3);
      classes[k] = sorteio < 0.33 ? 1 : 0;
    }
  }
  return { posicoes, classes };
}

export function formaHarness(n: number, semente: number): Float32Array {
  return gerarHarness(n, semente).posicoes;
}

const RAZAO_AUREA = (Math.sqrt(5) - 1) / 2;
const PESO_DO_COMPRIMENTO = 0.6;

/** Lado do desenho dentro da célula. */
export const ladoDaCelula = (espaco: number) => espaco * 0.76;

export const nivelDaCelula = (celula: number): NivelDoAtomic => (celula < FIRJAN.moleculas ? 0 : celula < FIRJAN.organismos ? 1 : 2);

/**
 * Centro de cada uma das 137 células do design system, centradas na origem; a última linha, incompleta, fica
 * centralizada, e cada faixa se afasta da anterior por `FIRJAN.vao`.
 */
export function gradeFirjan(): [number, number][] {
  const { celulas, colunas, espaco, vao } = FIRJAN;
  const linhas = Math.ceil(celulas / colunas);
  const vazias = linhas * colunas - celulas;
  return Array.from({ length: celulas }, (_, t) => {
    const linha = Math.floor(t / colunas);
    return [
      ((t % colunas) + (linha === linhas - 1 ? vazias / 2 : 0) - (colunas - 1) / 2) * espaco,
      ((linhas - 1) / 2 - linha) * espaco - (nivelDaCelula(t) - 1) * vao,
    ];
  });
}

/**
 * Grade de 137 componentes: cada célula desenha um componente do nível dela (`pontoDoComponente`). A célula recebe
 * mais partículas quanto mais comprido o traço (sem deixar ralos os componentes simples) e elas se espalham por igual neles; as duas sequências são de razão
 * áurea, então os primeiros 60% (o que o nível `medio` desenha) já cobrem tudo. `celulas` = índice 0 a 136.
 */
export function gerarFirjan(n: number, semente: number): { posicoes: Float32Array; celulas: Float32Array } {
  const rnd = criarAleatorio(semente);
  const grade = gradeFirjan();
  const lado = ladoDaCelula(FIRJAN.espaco);
  const acumulados: number[] = [];
  let soma = 0;
  for (let t = 0; t < FIRJAN.celulas; t++) {
    soma += Math.pow(comprimentoDoComponente(nivelDaCelula(t), desenhoDaCelula(t)), PESO_DO_COMPRIMENTO);
    acumulados.push(soma);
  }
  const fases = acumulados.map(() => rnd());
  const vezes = acumulados.map(() => 0);
  const inicio = rnd();
  const posicoes = new Float32Array(n * 3);
  const celulas = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const sorteio = ((inicio + k * RAZAO_AUREA) % 1) * soma;
    const t = Math.max(0, acumulados.findIndex((ate) => sorteio < ate));
    const [cx, cy] = grade[t] ?? [0, 0];
    const vez = vezes[t] ?? 0;
    vezes[t] = vez + 1;
    const [px, py] = pontoDoComponente(nivelDaCelula(t), desenhoDaCelula(t), ((fases[t] ?? 0) + vez * RAZAO_AUREA) % 1);
    posicoes.set([cx + px * lado, cy + py * lado, (rnd() - 0.5) * 0.04], k * 3);
    celulas[k] = t;
  }
  return { posicoes, celulas };
}

/** Desenho da célula: anda um por coluna e três por linha, então nem o vizinho do lado nem o de baixo se repete. */
export const desenhoDaCelula = (celula: number): number => (celula % FIRJAN.colunas) + Math.floor(celula / FIRJAN.colunas) * 3;

export function formaFirjan(n: number, semente: number): Float32Array {
  return gerarFirjan(n, semente).posicoes;
}

/** Anos da trajetória (nós `ano`), em ordem, com a fração `t` de cada um no eixo. */
export function anosDaTrajetoria(): { ano: number; t: number; destaque: boolean }[] {
  const anos = NOS.filter((no) => no.tipo === 'ano')
    .map((no) => ({ ano: Number(no.rotulo), destaque: no.destaque === true }))
    .sort((a, b) => a.ano - b.ano);
  const inicio = anos[0]?.ano ?? 0;
  const fim = anos[anos.length - 1]?.ano ?? inicio;
  return anos.map((item) => ({ ...item, t: fim > inicio ? (item.ano - inicio) / (fim - inicio) : 0 }));
}

export const eixoDaTrajetoria = (t: number): Vetor => [-EIXO_DA_TRAJETORIA / 2 + EIXO_DA_TRAJETORIA * t, 0, 0];

/** Espiral do primeiro ano a hoje: 55% em aglomerados nos anos, o resto numa hélice em volta do eixo. `tempos` = 0 a 1. */
export function gerarTrajetoria(n: number, semente: number): { posicoes: Float32Array; tempos: Float32Array } {
  const rnd = criarAleatorio(semente);
  const anos = anosDaTrajetoria();
  const posicoes = new Float32Array(n * 3);
  const tempos = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let t: number;
    let p: Vetor;
    const marco = rnd() < 0.55 ? anos[Math.floor(rnd() * anos.length)] : undefined;
    if (marco) {
      t = marco.t;
      const base = eixoDaTrajetoria(t);
      const ruido = gauss3(rnd, marco.destaque ? 0.42 : 0.28);
      p = [base[0] + ruido[0], base[1] + ruido[1], base[2] + ruido[2]];
    } else {
      t = rnd();
      const angulo = t * 46 + rnd() * 0.3;
      const raio = 0.34 + gauss(rnd) * 0.04;
      const base = eixoDaTrajetoria(t);
      p = [base[0], Math.cos(angulo) * raio, Math.sin(angulo) * raio];
    }
    posicoes.set(p, k * 3);
    tempos[k] = t;
  }
  return { posicoes, tempos };
}

export function formaTrajetoria(n: number, semente: number): Float32Array {
  return gerarTrajetoria(n, semente).posicoes;
}

/**
 * Trecho visível (t0, t1) do segmento entre os centros de `a` e `b` no chão: de onde ele sai da base de `a` até
 * onde entra na de `b`. Bases sobrepostas: o segmento inteiro.
 */
function trechoForaDasBases(a: BlocoNoEspaco, b: BlocoNoEspaco): [number, number] {
  const dx = Math.abs(b.centro[0] - a.centro[0]);
  const dz = Math.abs(b.centro[2] - a.centro[2]);
  const saida = (bloco: BlocoNoEspaco) =>
    Math.min(dx > 0 ? bloco.largura / 2 / dx : Infinity, dz > 0 ? bloco.profundidade / 2 / dz : Infinity);
  const t0 = saida(a);
  const t1 = 1 - saida(b);
  return t0 < t1 ? [t0, t1] : [0, 1];
}

/**
 * Diagrama de arquitetura do Bit (forma do capítulo `bit`), como o estágio 1 do protótipo: ~87% das partículas
 * nas faces dos blocos (na proporção da área; cor do bloco com brilho variado) e o resto nos cabos, rente ao chão
 * e só fora das bases (cor do cabo, mais fraca). Cores em RGB linear.
 */
export function gerarBit(n: number, semente: number): { posicoes: Float32Array; cores: Float32Array } {
  const rnd = criarAleatorio(semente);
  const blocos = ARQ.map(blocoNoEspaco);
  const areas = blocos.map(({ largura, altura, profundidade }) => largura * altura + largura * profundidade + altura * profundidade);
  const soma = areas.reduce((total, area) => total + area, 0) * 1.15;
  const coresDosBlocos = ARQ.map((bloco) => corLinear(bloco.cor));
  const indice = new Map(ARQ.map((bloco, i) => [bloco.id, i]));
  const cabos = LIG.map(([de, para, cor]) => {
    const a = blocos[indice.get(de) ?? 0];
    const b = blocos[indice.get(para) ?? 0];
    const trecho: [number, number] = a && b ? trechoForaDasBases(a, b) : [0, 1];
    return { a: a?.centro ?? [0, 0, 0], b: b?.centro ?? [0, 0, 0], trecho, cor: corLinear(cor) };
  });
  const posicoes = new Float32Array(n * 3);
  const cores = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    let resto = rnd() * soma;
    let escolhido = -1;
    for (let i = 0; i < areas.length; i++) {
      const area = areas[i] ?? 0;
      if (resto < area) {
        escolhido = i;
        break;
      }
      resto -= area;
    }
    const bloco = blocos[escolhido];
    if (bloco) {
      const medidas: Vetor = [bloco.largura, bloco.altura, bloco.profundidade];
      const v: Vetor = [(rnd() - 0.5) * medidas[0], (rnd() - 0.5) * medidas[1], (rnd() - 0.5) * medidas[2]];
      const eixo = Math.floor(rnd() * 3);
      v[eixo] = (rnd() < 0.5 ? -0.5 : 0.5) * (medidas[eixo] ?? 0);
      posicoes.set([bloco.centro[0] + v[0], bloco.altura / 2 + v[1], bloco.centro[2] + v[2]], k * 3);
      const cor = coresDosBlocos[escolhido] ?? [1, 1, 1];
      const brilho = 0.45 + rnd() * 0.5;
      cores.set([cor[0] * brilho, cor[1] * brilho, cor[2] * brilho], k * 3);
      continue;
    }
    const cabo = cabos[Math.floor(rnd() * cabos.length)];
    if (!cabo) continue;
    const t = cabo.trecho[0] + (cabo.trecho[1] - cabo.trecho[0]) * rnd();
    posicoes.set(
      [
        cabo.a[0] + (cabo.b[0] - cabo.a[0]) * t + (rnd() - 0.5) * 0.02,
        ALTURA_DO_CABO + rnd() * 0.01,
        cabo.a[2] + (cabo.b[2] - cabo.a[2]) * t + (rnd() - 0.5) * 0.02,
      ],
      k * 3,
    );
    const brilho = 0.3 + rnd() * 0.3;
    cores.set([cabo.cor[0] * brilho, cabo.cor[1] * brilho, cabo.cor[2] * brilho], k * 3);
  }
  return { posicoes, cores };
}

export function formaBit(n: number, semente: number): Float32Array {
  return gerarBit(n, semente).posicoes;
}

/** Ponto de partida (longe, atrás) e fase de cada partícula, para a chegada da abertura. */
export function gerarPartidas(n: number, semente: number): { inicios: Float32Array; fases: Float32Array } {
  const rnd = criarAleatorio(semente);
  const inicios = new Float32Array(n * 3);
  const fases = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const d = gauss3(rnd, 1);
    const modulo = Math.hypot(d[0], d[1], d[2]) || 1;
    const distancia = 30 + rnd() * 25;
    inicios.set([(d[0] / modulo) * distancia, (d[1] / modulo) * distancia, -Math.abs((d[2] / modulo) * distancia) - 10], k * 3);
    fases[k] = rnd() * 6.2832;
  }
  return { inicios, fases };
}

/**
 * Estrelas distantes do protótipo (raio 900 a 1200 lá) trazidas para dentro do alcance da câmera (raio 240 a 320,
 * centro em z = -40) com o tamanho na mesma proporção da distância: na tela, o mesmo céu.
 */
export function gerarEstrelasDistantes(n: number, semente: number): FormaColorida {
  const rnd = criarAleatorio(semente);
  const forma: FormaColorida = { posicoes: new Float32Array(n * 3), cores: new Float32Array(n * 3), tamanhos: new Float32Array(n) };
  for (let k = 0; k < n; k++) {
    const d = gauss3(rnd, 1);
    const modulo = Math.hypot(d[0], d[1], d[2]) || 1;
    const raio = 240 + rnd() * 80;
    forma.posicoes.set([(d[0] / modulo) * raio, (d[1] / modulo) * raio, (d[2] / modulo) * raio - 40], k * 3);
    const cor = deHsl(0.58 + rnd() * 0.1, 0.3, 0.75);
    const brilho = 0.25 + rnd() * 0.55;
    forma.cores.set([cor[0] * brilho, cor[1] * brilho, cor[2] * brilho], k * 3);
    forma.tamanhos[k] = (45 + Math.pow(rnd(), 5) * 140) * (raio / 1050);
  }
  return forma;
}

/** Poeira de fundo: casca de raio 28 a 73, azulada e fraca. */
export function gerarPoeira(n: number, semente: number): FormaColorida {
  const rnd = criarAleatorio(semente);
  const forma: FormaColorida = { posicoes: new Float32Array(n * 3), cores: new Float32Array(n * 3), tamanhos: new Float32Array(n) };
  for (let k = 0; k < n; k++) {
    const d = gauss3(rnd, 1);
    const modulo = Math.hypot(d[0], d[1], d[2]) || 1;
    const raio = 28 + Math.pow(rnd(), 0.6) * 45;
    forma.posicoes.set([(d[0] / modulo) * raio, (d[1] / modulo) * raio, (d[2] / modulo) * raio], k * 3);
    const cor = deHsl(0.6 + rnd() * 0.12, 0.35, 0.55 + rnd() * 0.3);
    const brilho = 0.18 + rnd() * 0.32;
    forma.cores.set([cor[0] * brilho, cor[1] * brilho, cor[2] * brilho], k * 3);
    forma.tamanhos[k] = 0.5 + Math.pow(rnd(), 4) * 2.2;
  }
  return forma;
}
