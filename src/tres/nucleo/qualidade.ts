import type { Nivel, SinaisDoAparelho } from './tipos';

export const AMOSTRAS_PARA_AJUSTAR = 90;
export const FPS_MINIMO = 27;

/**
 * Nível inicial a partir dos sinais do aparelho. Sem WebGL, com movimento reduzido ou economia de dados: só o HTML.
 * Poucos núcleos (2 ou menos) ou memória de 2 GB ou menos: sem bloom.
 */
export function escolherNivel(sinais: SinaisDoAparelho): Nivel {
  if (!sinais.webgl || sinais.reduzirMovimento || sinais.economizarDados) return 'estatico';
  if (sinais.memoriaGb !== null && sinais.memoriaGb <= 2) return 'medio';
  if (sinais.nucleos !== null && sinais.nucleos <= 2) return 'medio';
  return 'alto';
}

function mediana(valores: number[]): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  const central = ordenados[meio] ?? 0;
  if (ordenados.length % 2 === 1) return central;
  return ((ordenados[meio - 1] ?? central) + central) / 2;
}

/**
 * Janela fixa das últimas `AMOSTRAS_PARA_AJUSTAR` amostras de fps: anel e área de trabalho alocados uma vez, para
 * o laço de quadros não gerar lixo. Mesma regra de `ajustarPorQuadros`.
 */
export class JanelaDeFps {
  private readonly anel = new Float32Array(AMOSTRAS_PARA_AJUSTAR);
  private readonly trabalho = new Float32Array(AMOSTRAS_PARA_AJUSTAR);
  private proxima = 0;
  private cheias = 0;

  get total(): number {
    return this.cheias;
  }

  empurrar(fps: number): void {
    this.anel[this.proxima] = fps;
    this.proxima = (this.proxima + 1) % AMOSTRAS_PARA_AJUSTAR;
    if (this.cheias < AMOSTRAS_PARA_AJUSTAR) this.cheias += 1;
  }

  limpar(): void {
    this.proxima = 0;
    this.cheias = 0;
  }

  mediana(): number {
    const n = this.cheias;
    if (n === 0) return 0;
    this.trabalho.set(n === AMOSTRAS_PARA_AJUSTAR ? this.anel : this.anel.subarray(0, n));
    const ordenado = this.trabalho.subarray(0, n).sort();
    const meio = n >> 1;
    const central = ordenado[meio] ?? 0;
    return n % 2 === 1 ? central : ((ordenado[meio - 1] ?? central) + central) / 2;
  }

  ajustar(nivel: Nivel): Nivel {
    if (nivel === 'estatico' || this.cheias < AMOSTRAS_PARA_AJUSTAR) return nivel;
    if (this.mediana() >= FPS_MINIMO) return nivel;
    return nivel === 'alto' ? 'medio' : 'estatico';
  }
}

/** Rebaixa um nível quando a mediana das últimas 90 amostras de fps cai abaixo de 27. Nunca sobe. */
export function ajustarPorQuadros(nivel: Nivel, amostrasFps: number[]): Nivel {
  if (nivel === 'estatico' || amostrasFps.length < AMOSTRAS_PARA_AJUSTAR) return nivel;
  if (mediana(amostrasFps.slice(-AMOSTRAS_PARA_AJUSTAR)) >= FPS_MINIMO) return nivel;
  return nivel === 'alto' ? 'medio' : 'estatico';
}
