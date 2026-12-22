import { describe, expect, it } from 'vitest';
import { ARQ, blocoNoEspaco, LIG, subtituloDaPlaca, type Bloco } from './arquitetura-bit';

const bloco = (id: Bloco['id']): Bloco => {
  const achado = ARQ.find((item) => item.id === id);
  if (!achado) throw new Error(`sem o bloco ${id}`);
  return achado;
};

describe('placas com número vivo', () => {
  it('a placa da API mostra o número de comandos que a página mostra, marcado para os dados vivos', () => {
    expect(subtituloDaPlaca(bloco('api'), 'pt', '433')).toEqual([{ texto: '433', chave: 'comandos' }, { texto: ' comandos' }]);
    expect(subtituloDaPlaca(bloco('api'), 'en', '433')).toEqual([{ texto: '433', chave: 'comandos' }, { texto: ' commands' }]);
  });

  it('a placa do WhatsApp mostra o número de grupos que a página mostra', () => {
    expect(subtituloDaPlaca(bloco('whatsapp'), 'pt', '51')).toEqual([{ texto: '51', chave: 'grupos' }, { texto: ' grupos' }]);
    expect(subtituloDaPlaca(bloco('whatsapp'), 'en', '51')).toEqual([{ texto: '51', chave: 'grupos' }, { texto: ' groups' }]);
  });

  it('sem o número na página, a placa fica com o texto do build; bloco sem número vivo ignora o da página', () => {
    expect(subtituloDaPlaca(bloco('api'), 'pt', null)).toEqual([{ texto: '410 comandos' }]);
    expect(subtituloDaPlaca(bloco('api'), 'pt', '  ')).toEqual([{ texto: '410 comandos' }]);
    expect(subtituloDaPlaca(bloco('rabbit'), 'pt', '433')).toEqual([{ texto: 'filas + DLQ' }]);
  });
});

const setas = () => LIG.map(([de, para]) => `${de}→${para}`);

describe('fluxo da arquitetura do Bit', () => {
  it('o gateway entrega direto à API e a resposta volta pela fila: API → RabbitMQ → gateway', () => {
    expect(setas()).toEqual(expect.arrayContaining(['gateway→api', 'api→rabbit', 'rabbit→gateway']));
  });

  it('o gateway não publica no RabbitMQ e o RabbitMQ não entrega à API', () => {
    expect(setas().length).toBeGreaterThan(0);
    expect(setas()).not.toContain('gateway→rabbit');
    expect(setas()).not.toContain('rabbit→api');
  });

  it('8 blocos de ids únicos e 8 cabos, todos entre blocos existentes', () => {
    const ids = new Set(ARQ.map((bloco) => bloco.id));
    expect(ARQ).toHaveLength(8);
    expect(ids.size).toBe(8);
    expect(LIG).toHaveLength(8);
    expect(LIG.filter(([de, para]) => !ids.has(de) || !ids.has(para) || de === para)).toEqual([]);
  });
});

describe('conversão do plano do chão para o espaço do diagrama', () => {
  it('centro em X = (x + w/2 - 9,9)·0,6 e Z = (y + d/2 - 2,5)·0,6; base no chão e medidas na escala 0,6', () => {
    const rabbit = ARQ.find((bloco) => bloco.id === 'rabbit');
    expect(rabbit).toBeDefined();
    if (!rabbit) return;
    const espaco = blocoNoEspaco(rabbit);
    expect(espaco.centro[0]).toBeCloseTo(-3);
    expect(espaco.centro[1]).toBe(0);
    expect(espaco.centro[2]).toBeCloseTo(-2.76);
    expect(espaco.largura).toBeCloseTo(1.2);
    expect(espaco.altura).toBeCloseTo(0.6);
    expect(espaco.profundidade).toBeCloseTo(1.2);
  });
});
