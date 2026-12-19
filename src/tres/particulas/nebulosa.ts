import * as THREE from 'three';
import type { CapituloId } from '../../conteudo/ids';
import type { CamadaGlobal, ContextoDoQuadro, DefinicaoDaCamada, Palco } from '../nucleo/tipos';
import {
  criarAleatorio,
  DURACAO_DA_CHEGADA,
  FIRJAN,
  FLUXO_DO_HARNESS,
  gerarAbertura,
  gerarEstrelasDistantes,
  gerarFirjan,
  gerarHarness,
  gerarPartidas,
  gerarPoeira,
  gerarTrajetoria,
  particulasPadrao,
  SEMENTE,
} from './formas';
import { atualizarMascara } from './mascara';
import { misturarFormas } from './mistura';
import { atualizarParalaxe, ligarParalaxe, rotacaoDaParalaxe } from './paralaxe';
import { FRAGMENTO_DO_PONTO, VERTICE_DA_NEBULOSA, VERTICE_DO_PONTO } from './shaders';

/** Quantas formas os capítulos podem registrar (atributos `aExtra0..2`). */
export const VAGAS_DE_FORMA = 3;
/** Fração das partículas desenhadas no nível `medio` (os primeiros índices). */
export const FRACAO_NO_MEDIO = 0.6;
/** Ganho de brilho sem bloom (nível `medio`), para a nebulosa não apagar. */
export const BRILHO_SEM_BLOOM = 1.3;
/** Segundos da rampa de entrada de uma forma recém-registrada (sai da constelação para ela). */
export const DURACAO_DA_ENTRADA = 0.8;

const POEIRA = 1300;
const ESTRELAS_DESKTOP = 2600;
const ESTRELAS_CELULAR = 1400;
const FLUXO_NO_CELULAR = 5.2;

/** O que a nebulosa usa do palco (o `Palco` do núcleo serve). */
export interface PalcoDaNebulosa {
  cena: THREE.Scene;
  celular: boolean;
  nivel: Palco['nivel'];
  renderer: Pick<THREE.WebGLRenderer, 'getPixelRatio'>;
  veu: Palco['veu'];
}

const atributo = (dados: Float32Array, itens: number) => new THREE.BufferAttribute(dados, itens);

function permutacao(n: number, semente: number): Uint32Array {
  const rnd = criarAleatorio(semente);
  const ordem = Uint32Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = ordem[i] ?? i;
    ordem[i] = ordem[j] ?? j;
    ordem[j] = t;
  }
  return ordem;
}

function intercalar(posicoes: Float32Array, quarto: Float32Array): Float32Array {
  const n = quarto.length;
  const saida = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    saida.set(posicoes.subarray(k * 3, k * 3 + 3), k * 4);
    saida[k * 4 + 3] = quarto[k] ?? 0;
  }
  return saida;
}

function dados(tamanhos: Float32Array, fases: Float32Array): Float32Array {
  const saida = new Float32Array(tamanhos.length * 2);
  tamanhos.forEach((tamanho, k) => {
    saida[k * 2] = tamanho;
    saida[k * 2 + 1] = fases[k] ?? 0;
  });
  return saida;
}

function pontosDeFundo(
  forma: { posicoes: Float32Array; cores: Float32Array; tamanhos: Float32Array },
  inicios: Float32Array,
  fases: Float32Array,
): THREE.BufferGeometry {
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', atributo(forma.posicoes, 3));
  geometria.setAttribute('aInicio', atributo(inicios, 3));
  geometria.setAttribute('aCor', atributo(forma.cores, 3));
  geometria.setAttribute('aDados', atributo(dados(forma.tamanhos, fases), 2));
  return geometria;
}

/**
 * Camada global: um só `THREE.Points` que se transforma entre as formas dos capítulos pela posição da rolagem
 * (constelação, parede de hooks, grade de 137 e espiral da trajetória), mais a poeira e as estrelas distantes.
 * Gira com o parallax do mouse em todos os estágios; apaga sob o texto (véu do palco) e quando o sólido entra.
 */
export class Nebulosa implements CamadaGlobal {
  /** Número de partículas; toda forma registrada precisa de 3·`total` valores. */
  readonly total: number;
  /** Geometria das partículas (atributos `aExtra0..2`/`aCorExtra0..2` = formas registradas). */
  readonly geometria = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private readonly materialDeFundo: THREE.ShaderMaterial;
  private readonly grupo = new THREE.Group();
  private readonly fundos: { objeto: THREE.Points; total: number }[] = [];
  private readonly vagas: CapituloId[] = [];
  private readonly entradas: number[] = [];
  private readonly ordem: Uint32Array;
  private readonly palco: PalcoDaNebulosa;
  private desligarParalaxe: (() => void) | null = null;
  private readonly u = {
    tempo: { value: 0 },
    intro: { value: 0 },
    pix: { value: 1 },
    turbulencia: { value: 0 },
    vertical: { value: 0 },
    fluxo: { value: FLUXO_DO_HARNESS },
    brilho: { value: 1 },
    solidez: { value: 0 },
    pesos: { value: new THREE.Vector4(1, 0, 0, 0) },
    pesosExtras: { value: new THREE.Vector3() },
    grade: { value: new THREE.Vector3(FIRJAN.colunas, Math.ceil(FIRJAN.celulas / FIRJAN.colunas), FIRJAN.espaco) },
    visivel: { value: 1 },
  };

  constructor(palco: PalcoDaNebulosa) {
    this.palco = palco;
    this.total = particulasPadrao(palco.celular);
    const n = this.total;
    this.ordem = permutacao(n, SEMENTE + 8);
    const abertura = gerarAbertura(n, SEMENTE + 1);
    const harness = gerarHarness(n, SEMENTE + 2);
    const firjan = gerarFirjan(n, SEMENTE + 3);
    const trajetoria = gerarTrajetoria(n, SEMENTE + 4);
    const partidas = gerarPartidas(n, SEMENTE + 5);
    const geo = this.geometria;
    geo.setAttribute('position', atributo(abertura.posicoes, 3));
    geo.setAttribute('aCor', atributo(abertura.cores, 3));
    geo.setAttribute('aInicio', atributo(partidas.inicios, 3));
    geo.setAttribute('aDados', atributo(dados(abertura.tamanhos, partidas.fases), 2));
    geo.setAttribute('aHarness', atributo(intercalar(harness.posicoes, harness.classes), 4));
    geo.setAttribute('aFirjan', atributo(intercalar(firjan.posicoes, firjan.celulas), 4));
    geo.setAttribute('aTrajetoria', atributo(intercalar(trajetoria.posicoes, trajetoria.tempos), 4));
    for (let vaga = 0; vaga < VAGAS_DE_FORMA; vaga++) {
      geo.setAttribute(`aExtra${vaga}`, atributo(abertura.posicoes.slice(), 3));
      geo.setAttribute(`aCorExtra${vaga}`, atributo(abertura.cores.slice(), 3));
    }
    const u = this.u;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTempo: u.tempo,
        uIntro: u.intro,
        uPix: u.pix,
        uTurbulencia: u.turbulencia,
        uVertical: u.vertical,
        uFluxo: u.fluxo,
        uBrilho: u.brilho,
        uSolidez: u.solidez,
        uPesos: u.pesos,
        uPesosExtras: u.pesosExtras,
        uGrade: u.grade,
        ...palco.veu,
      },
      vertexShader: VERTICE_DA_NEBULOSA,
      fragmentShader: FRAGMENTO_DO_PONTO,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pontos = new THREE.Points(geo, this.material);
    pontos.frustumCulled = false;
    this.grupo.add(pontos);

    this.materialDeFundo = new THREE.ShaderMaterial({
      uniforms: { uTempo: u.tempo, uIntro: u.intro, uPix: u.pix, uBrilho: u.brilho, uVisivel: u.visivel, ...palco.veu },
      vertexShader: VERTICE_DO_PONTO,
      fragmentShader: FRAGMENTO_DO_PONTO,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const escala = palco.celular ? 0.6 : 1;
    const totalDaPoeira = Math.round(POEIRA * escala);
    const poeira = gerarPoeira(totalDaPoeira, SEMENTE + 6);
    const partidasDaPoeira = gerarPartidas(totalDaPoeira, SEMENTE + 7);
    const totalDeEstrelas = palco.celular ? ESTRELAS_CELULAR : ESTRELAS_DESKTOP;
    const estrelas = gerarEstrelasDistantes(totalDeEstrelas, SEMENTE + 9);
    const fasesDasEstrelas = gerarPartidas(totalDeEstrelas, SEMENTE + 10).fases;
    for (const [geometria, total] of [
      [pontosDeFundo(poeira, poeira.posicoes.map((valor) => valor * 1.6), partidasDaPoeira.fases), totalDaPoeira],
      [pontosDeFundo(estrelas, estrelas.posicoes, fasesDasEstrelas), totalDeEstrelas],
    ] as const) {
      const objeto = new THREE.Points(geometria, this.materialDeFundo);
      objeto.frustumCulled = false;
      this.fundos.push({ objeto, total });
    }
    palco.cena.add(...this.fundos.map(({ objeto }) => objeto), this.grupo);
  }

  /** Formas registradas, na ordem das vagas. */
  get formas(): readonly CapituloId[] {
    return this.vagas;
  }

  /**
   * Registra (ou troca, na mesma vaga e na hora) a forma de um capítulo: `posicoes` com 3·`total` valores e,
   * opcional, `cores` em RGB linear com 3·`total` (sem cores, cada partícula guarda a cor da constelação).
   * A primeira vez entra em rampa (`DURACAO_DA_ENTRADA`). Lança com tamanho errado ou sem vaga.
   */
  registrarForma(id: CapituloId, posicoes: Float32Array, cores?: Float32Array): void {
    const esperado = this.total * 3;
    if (posicoes.length !== esperado || (cores && cores.length !== esperado)) {
      throw new Error(`nebulosa: a forma de "${id}" precisa de ${esperado} valores (veio ${posicoes.length}).`);
    }
    let vaga = this.vagas.indexOf(id);
    if (vaga < 0) {
      if (this.vagas.length >= VAGAS_DE_FORMA) throw new Error(`nebulosa: sem vaga para a forma de "${id}".`);
      vaga = this.vagas.length;
      this.vagas.push(id);
      this.entradas.push(0);
    }
    this.trocar(`aExtra${vaga}`, posicoes);
    if (cores) this.trocar(`aCorExtra${vaga}`, cores);
  }

  /** Grava espalhando pelos índices (sempre a mesma permutação): o `medio` desenha só os primeiros 60%. */
  private trocar(nome: string, valores: Float32Array): void {
    const alvo = this.geometria.getAttribute(nome);
    if (!(alvo instanceof THREE.BufferAttribute)) return;
    const destino = alvo.array;
    this.ordem.forEach((origem, k) => {
      destino[k * 3] = valores[origem * 3] ?? 0;
      destino[k * 3 + 1] = valores[origem * 3 + 1] ?? 0;
      destino[k * 3 + 2] = valores[origem * 3 + 2] ?? 0;
    });
    alvo.needsUpdate = true;
  }

  /** Passa a girar com o mouse (o construtor não toca no DOM). */
  ligarAoPonteiro(): void {
    this.desligarParalaxe ??= ligarParalaxe();
  }

  atualizar(quadro: ContextoDoQuadro, tempo: number, dt: number): void {
    const u = this.u;
    for (let vaga = 0; vaga < this.entradas.length; vaga++) {
      this.entradas[vaga] = Math.min(1, (this.entradas[vaga] ?? 1) + dt / DURACAO_DA_ENTRADA);
    }
    const mistura = misturarFormas(quadro, this.vagas, this.entradas);
    const alto = this.palco.nivel === 'alto';
    const celular = this.palco.celular;
    const colunas = celular ? FIRJAN.colunasNoCelular : FIRJAN.colunas;
    atualizarMascara(this.palco.veu, quadro, celular);
    atualizarParalaxe(dt);
    this.grupo.rotation.copy(rotacaoDaParalaxe);
    u.tempo.value = tempo;
    u.intro.value = Math.min(1, tempo / DURACAO_DA_CHEGADA);
    u.pix.value = (this.palco.renderer.getPixelRatio() * window.innerHeight) / 900;
    u.turbulencia.value = mistura.turbulencia;
    u.vertical.value = celular ? 1 : 0;
    u.fluxo.value = celular ? FLUXO_NO_CELULAR : FLUXO_DO_HARNESS;
    u.brilho.value = alto ? 1 : BRILHO_SEM_BLOOM;
    u.solidez.value = quadro.solidez;
    u.pesos.value.set(mistura.constelacao, mistura.harness, mistura.firjan, mistura.trajetoria);
    u.pesosExtras.value.set(mistura.extras[0] ?? 0, mistura.extras[1] ?? 0, mistura.extras[2] ?? 0);
    u.grade.value.set(colunas, Math.ceil(FIRJAN.celulas / colunas), celular ? FIRJAN.espacoNoCelular : FIRJAN.espaco);
    u.visivel.value = 0.3 + 0.7 * Math.min(1, mistura.heroi);
    this.geometria.setDrawRange(0, alto ? this.total : Math.round(this.total * FRACAO_NO_MEDIO));
    for (const { objeto, total } of this.fundos) {
      objeto.geometry.setDrawRange(0, alto ? total : Math.round(total * FRACAO_NO_MEDIO));
    }
  }

  descartar(): void {
    this.desligarParalaxe?.();
    this.desligarParalaxe = null;
    this.palco.cena.remove(this.grupo, ...this.fundos.map(({ objeto }) => objeto));
    this.geometria.dispose();
    this.material.dispose();
    for (const { objeto } of this.fundos) objeto.geometry.dispose();
    this.materialDeFundo.dispose();
    if (montada === this) montada = null;
  }
}

let montada: Nebulosa | null = null;

/** A nebulosa montada, para um capítulo registrar a forma dele; null antes da camada montar ou depois de descartada. */
export function nebulosaMontada(): Nebulosa | null {
  return montada;
}

export const camada: DefinicaoDaCamada = {
  async montar(palco: Palco): Promise<CamadaGlobal> {
    const nebulosa = new Nebulosa(palco);
    nebulosa.ligarAoPonteiro();
    montada = nebulosa;
    return nebulosa;
  },
};
