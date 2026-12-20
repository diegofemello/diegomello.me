import { describe, expect, it } from 'vitest';
import { forcaDoClarao } from './clarao';
import {
  decidirPortao,
  depoisDoMergulho,
  type EstadoDoPortao,
  type EventoDoPortao,
  FOLGA_DA_INTENCAO_PX,
  LIMITE_DA_ESPERA,
  parametroNaEspera,
  PORTAO_FECHADO,
  PRAZO_DO_PORTAO_MS,
  rotuloDoPortao,
  teclaDeAvanco,
  ultrapassou,
} from './portao-da-sala';
import { estagioDaRolagem } from './rolagem';

const aplicar = (estado: EstadoDoPortao, ...eventos: EventoDoPortao[]) => {
  let atual = { estado, seguir: false };
  for (const evento of eventos) atual = decidirPortao(atual.estado, evento);
  return atual;
};

describe('decidirPortao: fechado, esperando e aberto', () => {
  it('fechado, a 1ª intenção barrada liga a espera e guarda a hora; a sala segue carregando', () => {
    const { estado, seguir } = aplicar(PORTAO_FECHADO, { tipo: 'intencao', agora: 1000 });
    expect(estado).toEqual({ fase: 'esperando', intencaoEm: 1000, montada: false });
    expect(seguir).toBe(false);
    expect(rotuloDoPortao(PORTAO_FECHADO)).toBe('carregando');
    expect(rotuloDoPortao(estado)).toBe('carregando');
  });

  it('esperando, uma nova intenção não adia o prazo', () => {
    const { estado } = aplicar(PORTAO_FECHADO, { tipo: 'intencao', agora: 1000 }, { tipo: 'intencao', agora: 7000 });
    expect(estado.intencaoEm).toBe(1000);
  });

  it('o prazo abre 10 s depois da 1ª intenção, nunca antes, e a página segue', () => {
    const esperando = aplicar(PORTAO_FECHADO, { tipo: 'intencao', agora: 1000 }).estado;
    expect(decidirPortao(esperando, { tipo: 'tempo', agora: 1000 + PRAZO_DO_PORTAO_MS - 1 }).estado.fase).toBe('esperando');
    const vencido = decidirPortao(esperando, { tipo: 'tempo', agora: 1000 + PRAZO_DO_PORTAO_MS });
    expect(vencido.estado.fase).toBe('aberto');
    expect(vencido.seguir).toBe(true);
    expect(rotuloDoPortao(vencido.estado)).toBe('livre');
  });

  it('fechado sem intenção, o tempo nunca abre', () => {
    expect(decidirPortao(PORTAO_FECHADO, { tipo: 'tempo', agora: 1e9 }).estado.fase).toBe('fechado');
  });

  it('a sala montou: abre; segue até ela só se houve intenção', () => {
    const semIntencao = decidirPortao(PORTAO_FECHADO, { tipo: 'pronta' });
    expect(semIntencao.estado.fase).toBe('aberto');
    expect(semIntencao.seguir).toBe(false);
    expect(rotuloDoPortao(semIntencao.estado)).toBe('pronta');
    const comIntencao = aplicar(PORTAO_FECHADO, { tipo: 'intencao', agora: 5 }, { tipo: 'pronta' });
    expect(comIntencao.estado.fase).toBe('aberto');
    expect(comIntencao.seguir).toBe(true);
    expect(rotuloDoPortao(comIntencao.estado)).toBe('pronta');
  });

  it('a sala desistiu: abre sem ela; segue se esperava', () => {
    const fechado = decidirPortao(PORTAO_FECHADO, { tipo: 'desistiu' });
    expect(fechado.estado.fase).toBe('aberto');
    expect(fechado.seguir).toBe(false);
    expect(rotuloDoPortao(fechado.estado)).toBe('livre');
    expect(aplicar(PORTAO_FECHADO, { tipo: 'intencao', agora: 5 }, { tipo: 'desistiu' }).seguir).toBe(true);
  });

  it.each(['ancora', 'estatico'] as const)('%s abre na hora, sem seguir, mesmo durante a espera', (tipo) => {
    const esperando = aplicar(PORTAO_FECHADO, { tipo: 'intencao', agora: 5 }).estado;
    for (const estado of [PORTAO_FECHADO, esperando]) {
      const decisao = decidirPortao(estado, { tipo });
      expect(decisao.estado.fase).toBe('aberto');
      expect(decisao.seguir).toBe(false);
    }
  });

  it('aberto é final: intenção e prazo não fecham; a sala que monta depois vira "pronta" sem seguir', () => {
    const aberto = decidirPortao(PORTAO_FECHADO, { tipo: 'ancora' }).estado;
    expect(aplicar(aberto, { tipo: 'intencao', agora: 1 }, { tipo: 'tempo', agora: 1e9 }).estado.fase).toBe('aberto');
    const montou = decidirPortao(aberto, { tipo: 'pronta' });
    expect(montou.seguir).toBe(false);
    expect(rotuloDoPortao(montou.estado)).toBe('pronta');
    expect(decidirPortao(montou.estado, { tipo: 'estatico' }).seguir).toBe(false);
  });
});

describe('parametroNaEspera: o mergulho desce por tempo sem chegar ao clarão', () => {
  const INICIO = 0.747;

  it('parte do parâmetro da última parada', () => {
    expect(parametroNaEspera(INICIO, 0)).toBeCloseTo(INICIO, 6);
  });

  it('desce sempre, rápido no começo e devagar depois, sem parar nunca', () => {
    let anterior = parametroNaEspera(INICIO, 0);
    for (let s = 0.25; s <= 60; s += 0.25) {
      const atual = parametroNaEspera(INICIO, s);
      expect(atual, `${s} s`).toBeGreaterThan(anterior);
      anterior = atual;
    }
    expect(parametroNaEspera(INICIO, 1) - INICIO).toBeGreaterThan(parametroNaEspera(INICIO, 10) - parametroNaEspera(INICIO, 9));
    expect(parametroNaEspera(INICIO, 10) - parametroNaEspera(INICIO, 9)).toBeGreaterThan(0.001);
  });

  it('nunca alcança o limite, nem em uma hora, e o limite fica antes do clarão (parâmetro 0,903 = 0,78 da descida)', () => {
    expect(parametroNaEspera(INICIO, 3600)).toBeLessThan(LIMITE_DA_ESPERA);
    expect(parametroNaEspera(INICIO, 6)).toBeGreaterThan(INICIO + 0.6 * (LIMITE_DA_ESPERA - INICIO));
    expect(LIMITE_DA_ESPERA).toBeLessThan(0.903);
  });

  it('partindo além do limite, não volta', () => {
    expect(parametroNaEspera(0.95, 5)).toBe(0.95);
  });
});

describe('depoisDoMergulho: destino que o portão fechado faria voltar', () => {
  const ALTURAS = [900, 1000, 1000, 1000, 1000, 1000, 3000, 2000];
  const TOPOS = ALTURAS.map((_, k) => ALTURAS.slice(0, k).reduce((soma, a) => soma + a, 0));
  const geometria = { topos: TOPOS, alturas: ALTURAS, alturaDocumento: 10900 + 600 };
  const JANELA = 800;
  const MERGULHO = 6;
  const naDescida = (d: number) => (TOPOS[MERGULHO] ?? 0) + d * (ALTURAS[MERGULHO] ?? 0) - JANELA / 2;
  const posicao = (rolagem: number) => estagioDaRolagem(geometria, rolagem, JANELA).posicao;

  it('as etapas do mergulho (até 0,68 da descida) e o que vem antes não contam', () => {
    for (const rolagem of [0, 2000, naDescida(0.3), naDescida(0.68)]) expect(depoisDoMergulho(posicao(rolagem), MERGULHO)).toBe(false);
  });

  it('o clarão, a sala e o fim da página contam', () => {
    for (const rolagem of [naDescida(0.8), TOPOS[7] ?? 0, geometria.alturaDocumento - JANELA]) {
      expect(depoisDoMergulho(posicao(rolagem), MERGULHO), String(rolagem)).toBe(true);
    }
    expect(forcaDoClarao(posicao(naDescida(0.8)), MERGULHO)).toBeGreaterThan(0);
  });
});

describe('intenção de avançar', () => {
  it('o toque que empurra mais de 40 px além da última parada é intenção', () => {
    expect(FOLGA_DA_INTENCAO_PX).toBe(40);
    expect(ultrapassou(5040, 5000)).toBe(false);
    expect(ultrapassou(5041, 5000)).toBe(true);
    expect(ultrapassou(4990, 5000)).toBe(false);
  });

  it('PageDown, seta para baixo, espaço e End avançam; Shift+espaço e o resto, não', () => {
    for (const tecla of ['PageDown', 'ArrowDown', ' ', 'End']) expect(teclaDeAvanco(tecla, false), tecla).toBe(true);
    expect(teclaDeAvanco(' ', true)).toBe(false);
    for (const tecla of ['PageUp', 'ArrowUp', 'Home', 'Tab', 'Enter', 'a']) expect(teclaDeAvanco(tecla, false), tecla).toBe(false);
  });
});
