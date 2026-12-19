import * as THREE from 'three';
import type { CapituloId } from '../../conteudo/ids';
import type { CamadaGlobal, ContextoDoQuadro, DefinicaoDaCamada, Palco } from '../nucleo/tipos';
import {
  DURACAO_DA_CHEGADA,
  FIRJAN,
  FLUXO_DO_HARNESS,
  gerarAbertura,
  gerarFirjan,
  gerarHarness,
  gerarPartidas,
  gerarPoeira,
  gerarTrajetoria,
  particulasPadrao,
  SEMENTE,
} from './formas';
import { atualizarMascara, uniformsDaMascara } from './mascara';
import { misturarFormas } from './mistura';
import { FRAGMENTO_DO_PONTO, VERTICE_DA_NEBULOSA, VERTICE_DO_PONTO } from './shaders';

/** Quantas formas os capítulos podem registrar (atributos `aExtra0..2`). */
export const VAGAS_DE_FORMA = 3;
/** Fração das partículas desenhadas no nível `medio`. */
export const FRACAO_NO_MEDIO = 0.6;
/** Ganho de brilho sem bloom (nível `medio`), para a nebulosa não apagar. */
export const BRILHO_SEM_BLOOM = 1.3;

const POEIRA = 1300;
const FLUXO_NO_CELULAR = 5.2;

const atributo = (dados: Float32Array, itens: number) => new THREE.BufferAttribute(dados, itens);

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

/**
 * Camada global: um só `THREE.Points` que se transforma entre as formas dos capítulos pela posição da rolagem
 * (constelação, parede de hooks, grade de 137 e espiral da trajetória), mais a poeira de fundo.
 */
export class Nebulosa implements CamadaGlobal {
  /** Número de partículas; toda forma registrada precisa de 3·`total` valores. */
  readonly total: number;
  private readonly geometria = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private readonly pontos: THREE.Points;
  private readonly geometriaDaPoeira = new THREE.BufferGeometry();
  private readonly materialDaPoeira: THREE.ShaderMaterial;
  private readonly poeira: THREE.Points;
  private readonly totalDaPoeira: number;
  private readonly registradas: CapituloId[] = [];
  private readonly palco: Palco;
  private readonly u = {
    tempo: { value: 0 },
    intro: { value: 0 },
    pix: { value: 1 },
    turbulencia: { value: 0 },
    vertical: { value: 0 },
    fluxo: { value: FLUXO_DO_HARNESS },
    brilho: { value: 1 },
    pesos: { value: new THREE.Vector4(1, 0, 0, 0) },
    pesosExtras: { value: new THREE.Vector3() },
    grade: { value: new THREE.Vector3(FIRJAN.colunas, Math.ceil(FIRJAN.celulas / FIRJAN.colunas), FIRJAN.espaco) },
    visivel: { value: 1 },
  };

  constructor(palco: Palco) {
    this.palco = palco;
    this.total = particulasPadrao(palco.celular);
    const n = this.total;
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
        uPesos: u.pesos,
        uPesosExtras: u.pesosExtras,
        uGrade: u.grade,
        ...uniformsDaMascara,
      },
      vertexShader: VERTICE_DA_NEBULOSA,
      fragmentShader: FRAGMENTO_DO_PONTO,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pontos = new THREE.Points(geo, this.material);
    this.pontos.frustumCulled = false;

    this.totalDaPoeira = Math.round(POEIRA * (palco.celular ? 0.6 : 1));
    const poeira = gerarPoeira(this.totalDaPoeira, SEMENTE + 6);
    const partidasDaPoeira = gerarPartidas(this.totalDaPoeira, SEMENTE + 7);
    const inicios = poeira.posicoes.map((valor) => valor * 1.6);
    this.geometriaDaPoeira.setAttribute('position', atributo(poeira.posicoes, 3));
    this.geometriaDaPoeira.setAttribute('aInicio', atributo(inicios, 3));
    this.geometriaDaPoeira.setAttribute('aCor', atributo(poeira.cores, 3));
    this.geometriaDaPoeira.setAttribute('aDados', atributo(dados(poeira.tamanhos, partidasDaPoeira.fases), 2));
    this.materialDaPoeira = new THREE.ShaderMaterial({
      uniforms: { uTempo: u.tempo, uIntro: u.intro, uPix: u.pix, uBrilho: u.brilho, uVisivel: u.visivel, ...uniformsDaMascara },
      vertexShader: VERTICE_DO_PONTO,
      fragmentShader: FRAGMENTO_DO_PONTO,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.poeira = new THREE.Points(this.geometriaDaPoeira, this.materialDaPoeira);
    this.poeira.frustumCulled = false;
    palco.cena.add(this.poeira, this.pontos);
  }

  /**
   * Registra (ou troca) a forma de um capítulo: `posicoes` com 3·`total` valores e, opcional, `cores` em RGB
   * linear com 3·`total` (sem cores, cada partícula guarda a cor da constelação). Lança com tamanho errado ou
   * sem vaga (no máximo `VAGAS_DE_FORMA` capítulos).
   */
  registrarForma(id: CapituloId, posicoes: Float32Array, cores?: Float32Array): void {
    const esperado = this.total * 3;
    if (posicoes.length !== esperado || (cores && cores.length !== esperado)) {
      throw new Error(`nebulosa: a forma de "${id}" precisa de ${esperado} valores (veio ${posicoes.length}).`);
    }
    let vaga = this.registradas.indexOf(id);
    if (vaga < 0) {
      if (this.registradas.length >= VAGAS_DE_FORMA) throw new Error(`nebulosa: sem vaga para a forma de "${id}".`);
      vaga = this.registradas.length;
      this.registradas.push(id);
    }
    this.trocar(`aExtra${vaga}`, posicoes);
    if (cores) this.trocar(`aCorExtra${vaga}`, cores);
  }

  private trocar(nome: string, valores: Float32Array): void {
    const alvo = this.geometria.getAttribute(nome);
    if (alvo instanceof THREE.BufferAttribute) {
      alvo.array.set(valores);
      alvo.needsUpdate = true;
    }
  }

  atualizar(quadro: ContextoDoQuadro, tempo: number): void {
    const u = this.u;
    const mistura = misturarFormas(quadro, this.registradas);
    const alto = this.palco.nivel === 'alto';
    const celular = this.palco.celular;
    const colunas = celular ? FIRJAN.colunasNoCelular : FIRJAN.colunas;
    atualizarMascara(quadro, celular);
    u.tempo.value = tempo;
    u.intro.value = Math.min(1, tempo / DURACAO_DA_CHEGADA);
    u.pix.value = (this.palco.renderer.getPixelRatio() * window.innerHeight) / 900;
    u.turbulencia.value = mistura.turbulencia;
    u.vertical.value = celular ? 1 : 0;
    u.fluxo.value = celular ? FLUXO_NO_CELULAR : FLUXO_DO_HARNESS;
    u.brilho.value = alto ? 1 : BRILHO_SEM_BLOOM;
    u.pesos.value.set(mistura.constelacao, mistura.harness, mistura.firjan, mistura.trajetoria);
    u.pesosExtras.value.set(mistura.extras[0] ?? 0, mistura.extras[1] ?? 0, mistura.extras[2] ?? 0);
    u.grade.value.set(colunas, Math.ceil(FIRJAN.celulas / colunas), celular ? FIRJAN.espacoNoCelular : FIRJAN.espaco);
    u.visivel.value = 0.3 + 0.7 * Math.min(1, mistura.heroi);
    this.geometria.setDrawRange(0, alto ? this.total : Math.round(this.total * FRACAO_NO_MEDIO));
    this.geometriaDaPoeira.setDrawRange(0, alto ? this.totalDaPoeira : Math.round(this.totalDaPoeira * FRACAO_NO_MEDIO));
  }

  descartar(): void {
    this.palco.cena.remove(this.poeira, this.pontos);
    this.geometria.dispose();
    this.material.dispose();
    this.geometriaDaPoeira.dispose();
    this.materialDaPoeira.dispose();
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
    montada = nebulosa;
    return nebulosa;
  },
};
