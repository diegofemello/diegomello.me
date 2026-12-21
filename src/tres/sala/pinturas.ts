import { CORES_DAS_FAMILIAS } from '../../dados/constelacao';
import { type Aleatorio, GRAUS, layoutDaConstelacao, NOS_DA_CONSTELACAO, PARES } from '../particulas/formas';

type Tela = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

function brilhar(g: Tela, x: number, y: number, raio: number, cor: string, forca: number): void {
  const halo = g.createRadialGradient(x, y, 0, x, y, raio);
  halo.addColorStop(0, cor);
  halo.addColorStop(1, 'transparent');
  g.globalAlpha = forca;
  g.fillStyle = halo;
  g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  g.globalAlpha = 1;
}

/** Assoalho de tábuas corridas: comprimentos e tons sorteados, veio fino ao longo da tábua e junta escura. */
export function pintarPiso(g: Tela, w: number, h: number, rnd: Aleatorio): void {
  const FILEIRAS = 22;
  const alto = h / FILEIRAS;
  for (let fileira = 0; fileira < FILEIRAS; fileira++) {
    const y = fileira * alto;
    for (let x = -rnd() * w * 0.25; x < w; ) {
      const comprimento = w * (0.2 + rnd() * 0.16);
      const matiz = 19 + rnd() * 6;
      const luz = 27 + rnd() * 8;
      g.fillStyle = `hsl(${matiz},${36 + rnd() * 8}%,${luz}%)`;
      g.fillRect(x, y, comprimento, alto);
      g.save();
      g.beginPath();
      g.rect(x, y, comprimento, alto);
      g.clip();
      for (let veio = 0; veio < 7; veio++) {
        const yv = y + rnd() * alto;
        const curva = (rnd() - 0.5) * alto * 0.5;
        g.strokeStyle = rnd() < 0.6 ? `hsla(${matiz},45%,${luz - 11}%,.4)` : `hsla(${matiz + 4},45%,${luz + 9}%,.24)`;
        g.lineWidth = 0.6 + rnd() * 1.4;
        g.beginPath();
        g.moveTo(x, yv);
        g.quadraticCurveTo(x + comprimento / 2, yv + curva, x + comprimento, yv + curva * 0.3);
        g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(18,8,3,.5)';
      g.fillRect(x + comprimento - 1.5, y, 1.5, alto);
      x += comprimento;
    }
    g.fillStyle = 'rgba(18,8,3,.5)';
    g.fillRect(0, y + alto - 1.5, w, 1.5);
  }
}

/** Parede: a cor com a sombra do encontro com o piso e com a outra parede (o canto fica em `canto`). */
export function pintarParede(g: Tela, w: number, h: number, cor: string, canto: 'esquerda' | 'direita'): void {
  g.fillStyle = cor;
  g.fillRect(0, 0, w, h);
  const rodape = g.createLinearGradient(0, h, 0, h * 0.62);
  rodape.addColorStop(0, 'rgba(70,30,14,.42)');
  rodape.addColorStop(0.35, 'rgba(70,30,14,.14)');
  rodape.addColorStop(1, 'rgba(70,30,14,0)');
  g.fillStyle = rodape;
  g.fillRect(0, 0, w, h);
  const [de, ate] = canto === 'esquerda' ? [0, w * 0.2] : [w, w * 0.8];
  const quina = g.createLinearGradient(de, 0, ate, 0);
  quina.addColorStop(0, 'rgba(70,30,14,.27)');
  quina.addColorStop(0.4, 'rgba(70,30,14,.1)');
  quina.addColorStop(1, 'rgba(70,30,14,0)');
  g.fillStyle = quina;
  g.fillRect(0, 0, w, h);
}

export function pintarTapete(g: Tela, w: number, h: number): void {
  g.fillStyle = '#9c8a7a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#b9a796';
  g.fillRect(18, 18, w - 36, h - 36);
  g.save();
  g.beginPath();
  g.rect(18, 18, w - 36, h - 36);
  g.clip();
  g.lineWidth = 26;
  for (let i = 0; i < 7; i++) {
    g.strokeStyle = i % 2 ? 'rgba(140,124,110,.6)' : 'rgba(214,202,188,.55)';
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = 34 + i * 54 + Math.sin(x * 0.018 + i) * 20;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(60,44,34,.1)';
  for (let y = 18; y < h - 18; y += 4) g.fillRect(18, y, w - 36, 1.4);
  g.restore();
}

type Ponto = readonly [number, number];

/** Morro como curva suave pelos pontos (fração da largura e da altura), fechada na linha `base`. */
function morro(g: Tela, w: number, h: number, pontos: readonly Ponto[], base: number, cor: string | CanvasGradient): void {
  g.fillStyle = cor;
  g.beginPath();
  const [inicio] = pontos;
  if (!inicio) return;
  g.moveTo(inicio[0] * w, base * h);
  g.lineTo(inicio[0] * w, inicio[1] * h);
  for (let k = 1; k < pontos.length; k++) {
    const [ax, ay] = pontos[k - 1] ?? inicio;
    const [bx, by] = pontos[k] ?? inicio;
    g.quadraticCurveTo(ax * w, ay * h, ((ax + bx) / 2) * w, ((ay + by) / 2) * h);
  }
  const fim = pontos.at(-1) ?? inicio;
  g.lineTo(fim[0] * w, fim[1] * h);
  g.lineTo(fim[0] * w, base * h);
  g.closePath();
  g.fill();
}

const PAO_DE_ACUCAR: readonly Ponto[] = [
  [0.6, 0.72],
  [0.625, 0.7],
  [0.645, 0.6],
  [0.66, 0.44],
  [0.685, 0.335],
  [0.725, 0.325],
  [0.755, 0.38],
  [0.78, 0.52],
  [0.8, 0.64],
  [0.84, 0.7],
  [0.88, 0.725],
];
const MORRO_DA_URCA: readonly Ponto[] = [
  [0.42, 0.725],
  [0.46, 0.7],
  [0.49, 0.62],
  [0.52, 0.565],
  [0.56, 0.56],
  [0.59, 0.61],
  [0.62, 0.68],
  [0.66, 0.725],
];
const CORCOVADO: readonly Ponto[] = [
  [-0.05, 0.6],
  [0.02, 0.55],
  [0.08, 0.5],
  [0.13, 0.4],
  [0.165, 0.27],
  [0.185, 0.215],
  [0.205, 0.265],
  [0.25, 0.42],
  [0.31, 0.5],
  [0.37, 0.57],
  [0.44, 0.64],
  [0.52, 0.7],
];
const LINHA_DA_AGUA = 0.73;

/** O Cristo no alto do Corcovado: silhueta clara com o halo dos refletores. */
function cristo(g: Tela, x: number, y: number, escala: number): void {
  brilhar(g, x, y - 9 * escala, 46 * escala, '#ffeccb', 0.5);
  g.fillStyle = '#fff6e3';
  g.fillRect(x - 1.6 * escala, y - 14 * escala, 3.2 * escala, 14 * escala);
  g.fillRect(x - 8.5 * escala, y - 12.4 * escala, 17 * escala, 2 * escala);
  g.beginPath();
  g.arc(x, y - 16 * escala, 1.7 * escala, 0, TAU);
  g.fill();
}

/** O Rio à noite pela janela: Corcovado com o Cristo, Morro da Urca, Pão de Açúcar com o bondinho e a baía. */
export function pintarVistaDoRio(g: Tela, w: number, h: number, rnd: Aleatorio): void {
  const agua = LINHA_DA_AGUA * h;
  const ceu = g.createLinearGradient(0, 0, 0, agua);
  ceu.addColorStop(0, '#060b1f');
  ceu.addColorStop(0.5, '#132050');
  ceu.addColorStop(0.82, '#3a3a70');
  ceu.addColorStop(1, '#7a5668');
  g.fillStyle = ceu;
  g.fillRect(0, 0, w, agua);
  for (let i = 0; i < 230; i++) {
    const y = Math.pow(rnd(), 1.6) * h * 0.46;
    g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.7})`;
    const lado = rnd() < 0.1 ? 2.4 : 1.4;
    g.fillRect(rnd() * w, y, lado, lado);
  }
  const lua: Ponto = [0.43 * w, 0.17 * h];
  brilhar(g, lua[0], lua[1], h * 0.26, '#cdd8ff', 0.4);
  g.fillStyle = '#f3f2ea';
  g.beginPath();
  g.arc(lua[0], lua[1], h * 0.028, 0, TAU);
  g.fill();

  morro(g, w, h, [[-0.02, 0.66], [0.2, 0.62], [0.4, 0.65], [0.62, 0.6], [0.8, 0.63], [0.92, 0.58], [1.02, 0.62]], LINHA_DA_AGUA, '#33335f');
  const encosta = g.createLinearGradient(0, h * 0.2, 0, agua);
  encosta.addColorStop(0, '#141a3a');
  encosta.addColorStop(1, '#2b2546');
  morro(g, w, h, CORCOVADO, LINHA_DA_AGUA, encosta);
  cristo(g, 0.187 * w, 0.236 * h, h / 460);

  for (let x = -4; x < w * 0.47; ) {
    const largura = 9 + rnd() * 20;
    const altura = h * (0.03 + rnd() * 0.075) * (x < w * 0.34 ? 1 : 0.6);
    g.fillStyle = `hsl(236,30%,${10 + rnd() * 6}%)`;
    g.fillRect(x, agua - altura, largura, altura);
    for (let yj = agua - altura + 4; yj < agua - 4; yj += 6.5) {
      for (let xj = x + 2.5; xj < x + largura - 3; xj += 5.5) {
        if (rnd() < 0.5) continue;
        g.fillStyle = rnd() < 0.78 ? '#ffcd85' : '#eaf0ff';
        g.fillRect(xj, yj, 2.4, 2.8);
      }
    }
    x += largura + 1;
  }

  const pedra = g.createLinearGradient(0, h * 0.32, 0, agua);
  pedra.addColorStop(0, '#0a0e24');
  pedra.addColorStop(1, '#1b1833');
  morro(g, w, h, MORRO_DA_URCA, LINHA_DA_AGUA, pedra);
  morro(g, w, h, PAO_DE_ACUCAR, LINHA_DA_AGUA, pedra);
  const topoDaUrca: Ponto = [0.555 * w, 0.572 * h];
  const topoDoPao: Ponto = [0.7 * w, 0.345 * h];
  g.strokeStyle = 'rgba(214,222,255,.5)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(...topoDaUrca);
  g.quadraticCurveTo(0.635 * w, 0.5 * h, ...topoDoPao);
  g.stroke();
  brilhar(g, 0.632 * w, 0.482 * h, 13, '#ffe2a6', 0.9);
  g.fillStyle = '#fff1cf';
  g.fillRect(0.632 * w - 4, 0.482 * h - 2, 8, 5);
  for (const [x, y] of [topoDaUrca, topoDoPao]) {
    brilhar(g, x, y, 20, '#ffd28a', 0.8);
    g.fillStyle = '#ffe9bd';
    g.fillRect(x - 5, y - 2, 10, 3);
  }

  const mar = g.createLinearGradient(0, agua, 0, h);
  mar.addColorStop(0, '#2d2a4e');
  mar.addColorStop(0.35, '#121a3d');
  mar.addColorStop(1, '#070c20');
  g.fillStyle = mar;
  g.fillRect(0, agua, w, h - agua);
  for (let i = 0; i < 150; i++) {
    const x = rnd() < 0.72 ? rnd() * w * 0.5 : rnd() * w;
    const cor = rnd() < 0.8 ? '#ffc277' : '#dfe8ff';
    brilhar(g, x, agua - 1 - rnd() * 4, 5 + rnd() * 5, cor, 0.75);
    g.fillStyle = cor;
    g.fillRect(x - 1, agua - 3, 2, 2);
    const alcance = (h - agua) * (0.25 + rnd() * 0.6);
    for (let y = agua + 2; y < agua + alcance; y += 4) {
      g.globalAlpha = 0.34 * (1 - (y - agua) / alcance);
      g.fillRect(x - 2 + Math.sin(y * 0.6 + i) * 1.8, y, 4 + rnd() * 3, 1.6);
    }
    g.globalAlpha = 1;
  }
  for (let y = agua + 5; y < h; y += 5) {
    g.fillStyle = `rgba(205,216,255,${0.2 * (1 - (y - agua) / (h - agua)) + 0.05})`;
    const largura = 10 + rnd() * 34;
    g.fillRect(lua[0] - largura / 2 + (rnd() - 0.5) * 12, y, largura, 1.5);
  }
}

/** Tela da TV: a constelação da abertura do próprio site, com os mesmos nós, ligações e cores. */
export function pintarTv(g: Tela, w: number, h: number, rnd: Aleatorio): void {
  g.fillStyle = '#04060f';
  g.fillRect(0, 0, w, h);
  brilhar(g, w * 0.55, h * 0.5, w * 0.5, '#33406f', 0.55);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(200,212,255,${0.1 + rnd() * 0.5})`;
    g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
  }
  const layout = layoutDaConstelacao();
  const naTela = (i: number): Ponto => {
    const [x, y] = layout[i] ?? [0, 0, 0];
    return [w * 0.5 + (x / 12.4) * w, h * 0.5 - (y / 11.4) * h * 0.92];
  };
  g.lineWidth = 2.6;
  for (const [a, b] of PARES) {
    g.strokeStyle = 'rgba(196,208,246,.5)';
    g.beginPath();
    g.moveTo(...naTela(a));
    g.lineTo(...naTela(b));
    g.stroke();
  }
  NOS_DA_CONSTELACAO.forEach((no, i) => {
    const [x, y] = naTela(i);
    const cor = CORES_DAS_FAMILIAS[no.familia];
    const raio = no.porte === 3 ? 120 : no.porte === 2 ? 80 : 40 + (GRAUS[i] ?? 0) * 2;
    brilhar(g, x, y, raio, cor, 1);
    brilhar(g, x, y, raio * 0.5, cor, 0.9);
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.arc(x, y, no.porte === 3 ? 11 : no.porte === 2 ? 8 : 4.4, 0, TAU);
    g.fill();
  });
}
