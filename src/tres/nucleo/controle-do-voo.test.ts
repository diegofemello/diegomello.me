import { describe, expect, it } from 'vitest';
import { criarControleDoVoo, ESPERA_DO_VIGIA_MS, FOLGA_DA_RESERVA_MS } from './controle-do-voo';
import { DURACAO_DO_VOO_MS } from './voo';

function montar(visivel = true) {
  let relogio = 0;
  let proximo = 1;
  const pendentes = new Map<number, { quando: number; acao: () => void }>();
  const navegacoes: string[] = [];
  let desfeitos = 0;
  const estado = { visivel };
  const controle = criarControleDoVoo({
    agendar: (acao, ms) => {
      const id = proximo++;
      pendentes.set(id, { quando: relogio + ms, acao });
      return id;
    },
    desagendar: (id) => {
      pendentes.delete(id);
    },
    navegar: (href) => {
      navegacoes.push(href);
    },
    visivel: () => estado.visivel,
    desfazer: () => {
      desfeitos += 1;
    },
  });
  const avancar = (ms: number) => {
    const alvo = relogio + ms;
    for (;;) {
      const devido = [...pendentes.entries()].filter(([, t]) => t.quando <= alvo).sort((a, b) => a[1].quando - b[1].quando)[0];
      if (!devido) break;
      pendentes.delete(devido[0]);
      relogio = devido[1].quando;
      devido[1].acao();
    }
    relogio = alvo;
  };
  return { controle, avancar, navegacoes, estado, pendentes, desfeitos: () => desfeitos };
}

const RESERVA = DURACAO_DO_VOO_MS + FOLGA_DA_RESERVA_MS;

describe('controle do voo: a reserva não navega uma segunda vez', () => {
  it('sem interrupção, a reserva navega uma vez só', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.avancar(RESERVA);
    expect(t.navegacoes).toEqual(['/firjan']);
  });

  it('o quadro que conclui o voo navega e a reserva depois não repete', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.avancar(DURACAO_DO_VOO_MS);
    t.controle.concluir();
    t.avancar(RESERVA);
    expect(t.navegacoes).toEqual(['/firjan']);
  });

  it('pageshow persistido cancela a reserva pendente e não navega de novo', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.avancar(DURACAO_DO_VOO_MS);
    t.controle.concluir();
    t.controle.aoRestaurar(true);
    t.avancar(RESERVA * 2);
    expect(t.navegacoes).toEqual(['/firjan']);
    expect(t.controle.href()).toBeNull();
    expect(t.desfeitos()).toBe(1);
  });

  it('pageshow sem persistência não mexe em nada', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.controle.aoRestaurar(false);
    expect(t.controle.href()).toBe('/firjan');
    expect(t.desfeitos()).toBe(0);
  });

  it('pagehide cancela a reserva e o vigia', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.controle.aoSair();
    t.avancar(RESERVA * 4);
    expect(t.navegacoes).toEqual([]);
    expect(t.pendentes.size).toBe(0);
  });

  it('a reserva só navega se o voo ainda é o mesmo href', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.controle.cancelar();
    t.controle.iniciar('/harness');
    t.avancar(RESERVA);
    expect(t.navegacoes).toEqual(['/harness']);
  });

  it('não inicia um segundo voo enquanto um está em andamento', () => {
    const t = montar();
    expect(t.controle.iniciar('/firjan')).toBe(true);
    expect(t.controle.iniciar('/harness')).toBe(false);
    expect(t.controle.href()).toBe('/firjan');
  });
});

describe('controle do voo: nunca deixa a tela presa', () => {
  it('navegação pendente que não conclui, com a página visível, restaura a página e zera o voo', () => {
    const t = montar(true);
    t.controle.iniciar('/firjan');
    t.avancar(RESERVA);
    expect(t.navegacoes).toEqual(['/firjan']);
    t.avancar(ESPERA_DO_VIGIA_MS);
    expect(t.controle.href()).toBeNull();
    expect(t.desfeitos()).toBe(1);
  });

  it('com a página oculta o vigia não restaura nada', () => {
    const t = montar(true);
    t.controle.iniciar('/firjan');
    t.avancar(RESERVA);
    t.estado.visivel = false;
    t.avancar(ESPERA_DO_VIGIA_MS);
    expect(t.desfeitos()).toBe(0);
  });

  it('navigateerror cancela o voo e restaura a página', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.avancar(RESERVA);
    t.controle.aoFalhar();
    expect(t.controle.href()).toBeNull();
    expect(t.desfeitos()).toBe(1);
  });

  it('depois de zerado, um novo voo é possível', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.avancar(RESERVA + ESPERA_DO_VIGIA_MS);
    expect(t.controle.iniciar('/bit')).toBe(true);
  });
});

describe('controle do voo: outra navegação do usuário cancela o voo', () => {
  it('clicar em outro link durante o voo cancela a reserva e restaura a página', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.avancar(200);
    t.controle.aoCliqueEmLink('/en');
    t.avancar(RESERVA * 2);
    expect(t.navegacoes).toEqual([]);
    expect(t.controle.href()).toBeNull();
    expect(t.desfeitos()).toBe(1);
  });

  it('clicar no próprio link do voo não cancela', () => {
    const t = montar();
    t.controle.iniciar('/firjan');
    t.controle.aoCliqueEmLink('/firjan');
    expect(t.controle.href()).toBe('/firjan');
    expect(t.desfeitos()).toBe(0);
  });

  it('sem voo, o clique em link não faz nada', () => {
    const t = montar();
    t.controle.aoCliqueEmLink('/en');
    expect(t.desfeitos()).toBe(0);
  });
});
