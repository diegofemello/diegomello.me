import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  carregarContribuicoes,
  dataDoDia,
  type DiaDeContribuicao,
  DIAS_NO_GRAFICO,
  diasComContribuicao,
  normalizarContribuicoes,
  recorde,
  resumoDoGrafico,
  rotuloDoDia,
  rotuloDoUltimoDia,
  rotulosDeMes,
  URL_DAS_CONTRIBUICOES,
} from './contribuicoes';

const DIA_MS = 86_400_000;

function serie(inicio: string, ns: readonly number[]): DiaDeContribuicao[] {
  const base = Date.parse(`${inicio}T00:00:00Z`);
  return ns.map((n, i) => ({ data: new Date(base + i * DIA_MS).toISOString().slice(0, 10), n }));
}

const repetir = (total: number, n = 1) => Array.from({ length: total }, () => n);

describe('normalizarContribuicoes', () => {
  it('devolve null para {}', () => {
    expect(normalizarContribuicoes({})).toBeNull();
  });

  it('devolve null quando algum dia tem n negativo', () => {
    expect(normalizarContribuicoes({ dias: [{ data: '2026-11-28', n: 3 }, { data: '2026-11-29', n: -1 }] })).toBeNull();
  });

  it('devolve null para data inválida', () => {
    expect(normalizarContribuicoes({ dias: [{ data: '2026-02-30', n: 1 }] })).toBeNull();
    expect(normalizarContribuicoes({ dias: [{ data: 'ontem', n: 1 }] })).toBeNull();
  });

  it('devolve null para dias vazio, não lista ou n que não é inteiro', () => {
    expect(normalizarContribuicoes({ dias: [] })).toBeNull();
    expect(normalizarContribuicoes({ dias: 'muitos' })).toBeNull();
    expect(normalizarContribuicoes(null)).toBeNull();
    expect(normalizarContribuicoes({ dias: [{ data: '2026-11-29', n: 1.5 }] })).toBeNull();
    expect(normalizarContribuicoes({ dias: [{ data: '2026-11-29', n: '3' }] })).toBeNull();
  });

  it('ordena por data e guarda só data e n', () => {
    const json = {
      atualizadoEm: '2026-12-01T09:17:00Z',
      dias: [
        { data: '2026-11-30', n: 2, extra: true },
        { data: '2026-11-28', n: 0 },
        { data: '2026-11-29', n: 59 },
      ],
    };
    expect(normalizarContribuicoes(json)).toEqual([
      { data: '2026-11-28', n: 0 },
      { data: '2026-11-29', n: 59 },
      { data: '2026-11-30', n: 2 },
    ]);
  });

  it('devolve null com dia faltando ou repetido (uma coluna por dia, sem buraco)', () => {
    expect(normalizarContribuicoes({ dias: [{ data: '2026-11-28', n: 1 }, { data: '2026-11-30', n: 1 }] })).toBeNull();
    expect(normalizarContribuicoes({ dias: [{ data: '2026-11-28', n: 1 }, { data: '2026-11-28', n: 2 }] })).toBeNull();
  });

  it(`guarda só os últimos ${DIAS_NO_GRAFICO} dias`, () => {
    const dias = serie('2025-01-01', repetir(DIAS_NO_GRAFICO + 9));
    const normalizado = normalizarContribuicoes({ dias });
    expect(normalizado).toHaveLength(DIAS_NO_GRAFICO);
    expect(normalizado?.[0]).toEqual(dias[9]);
  });
});

describe('rotulosDeMes', () => {
  it('omite o 1º rótulo quando faltam menos de 28 dias para o início do mês seguinte', () => {
    expect(rotulosDeMes(serie('2025-12-14', repetir(80)))).toEqual([
      { indice: 18, rotulo: 'jan 26' },
      { indice: 49, rotulo: 'fev' },
      { indice: 77, rotulo: 'mar' },
    ]);
    expect(rotulosDeMes(serie('2026-02-02', repetir(40)))).toEqual([{ indice: 27, rotulo: 'mar 26' }]);
  });

  it('mantém o 1º rótulo, com o ano, quando faltam 28 dias ou mais', () => {
    expect(rotulosDeMes(serie('2026-02-01', repetir(40)))).toEqual([
      { indice: 0, rotulo: 'fev 26' },
      { indice: 28, rotulo: 'mar' },
    ]);
    expect(rotulosDeMes(serie('2026-10-03', repetir(60)))).toEqual([
      { indice: 0, rotulo: 'out 26' },
      { indice: 29, rotulo: 'nov' },
      { indice: 59, rotulo: 'dez' },
    ]);
  });

  it('janeiro leva o ano mesmo no meio da série', () => {
    expect(rotulosDeMes(serie('2025-11-20', repetir(60)))).toEqual([
      { indice: 11, rotulo: 'dez 25' },
      { indice: 42, rotulo: 'jan 26' },
    ]);
  });

  it('em inglês, mês com maiúscula e ano com apóstrofo', () => {
    expect(rotulosDeMes(serie('2025-12-14', repetir(80)), 'en')).toEqual([
      { indice: 18, rotulo: "Jan '26" },
      { indice: 49, rotulo: 'Feb' },
      { indice: 77, rotulo: 'Mar' },
    ]);
  });
});

describe('recorde', () => {
  it('devolve o dia de maior n', () => {
    expect(recorde(serie('2026-11-27', [3, 59, 10]))).toEqual({ data: '2026-11-28', n: 59 });
  });

  it('no empate fica a data mais antiga', () => {
    const dias = [
      { data: '2026-11-29', n: 59 },
      { data: '2026-11-02', n: 59 },
      { data: '2026-11-10', n: 4 },
    ];
    expect(recorde(dias)).toEqual({ data: '2026-11-02', n: 59 });
  });
});

describe('rotuloDoDia', () => {
  it('em português, com plural e dia da semana', () => {
    expect(rotuloDoDia({ data: '2026-11-29', n: 59 }, 'pt')).toBe('59 contribuições · dom 29/11');
    expect(rotuloDoDia({ data: '2026-11-29', n: 1 }, 'pt')).toBe('1 contribuição · dom 29/11');
    expect(rotuloDoDia({ data: '2026-01-05', n: 0 }, 'pt')).toBe('0 contribuições · seg 05/01');
  });

  it('em inglês', () => {
    expect(rotuloDoDia({ data: '2026-11-29', n: 59 }, 'en')).toBe('59 contributions · Sun, Nov 29');
    expect(rotuloDoDia({ data: '2026-11-29', n: 1 }, 'en')).toBe('1 contribution · Sun, Nov 29');
  });
});

describe('dataDoDia', () => {
  it('formata a data como no rótulo do gráfico, nos dois idiomas', () => {
    const dia = { data: '2026-12-13', n: 121 };
    expect(dataDoDia(dia, 'pt')).toBe('dom 13/12');
    expect(dataDoDia(dia, 'en')).toBe('Sun, Dec 13');
  });
});

describe('diasComContribuicao', () => {
  it('conta só os dias com n > 0, na janela inteira que o gráfico recebeu', () => {
    const dias = serie('2026-01-01', [0, 3, 0, 1, 12, 0]);
    expect(diasComContribuicao(dias)).toBe(3);
  });

  it('com 371 dias (a janela do gráfico) conta nos 371, não nos últimos 365', () => {
    const dias = normalizarContribuicoes({ dias: serie('2025-12-01', repetir(400, 1)) }) ?? [];
    expect(dias).toHaveLength(DIAS_NO_GRAFICO);
    expect(diasComContribuicao(dias)).toBe(371);
  });

  it('lista vazia: zero', () => {
    expect(diasComContribuicao([])).toBe(0);
  });
});

describe('rotuloDoUltimoDia', () => {
  const ultimo = { data: '2026-12-19', n: 4 };

  it('diz hoje quando a última data é a data UTC do navegador ou está a até 2 dias dela', () => {
    expect(rotuloDoUltimoDia(ultimo, 'pt', new Date('2026-12-19T15:00:00Z'))).toBe('hoje');
    expect(rotuloDoUltimoDia(ultimo, 'pt', new Date('2026-12-21T00:30:00Z'))).toBe('hoje');
    expect(rotuloDoUltimoDia(ultimo, 'en', new Date('2026-12-18T23:59:00Z'))).toBe('today');
  });

  it('com a cópia velha (mais de 2 dias), mostra a data do último dia', () => {
    expect(rotuloDoUltimoDia(ultimo, 'pt', new Date('2026-12-22T09:00:00Z'))).toBe('sáb 19/12');
    expect(rotuloDoUltimoDia(ultimo, 'en', new Date('2027-01-30T09:00:00Z'))).toBe('Sat, Dec 19');
  });
});

describe('resumoDoGrafico', () => {
  const dias = serie('2026-12-10', [5, 9, 121, 0, 2, 7, 8, 11]);
  const modelo = 'Recorde {n}, em {data}. Último dia: {ultimo}. Dias: {dias}.';

  it('sai dos mesmos dados do gráfico: recorde, data do recorde, último dia e dias ativos', () => {
    expect(resumoDoGrafico(dias, 'pt', modelo)).toBe('Recorde 121, em sáb 12/12. Último dia: qui 17/12. Dias: 7.');
  });

  it('formata o número e a data no idioma do modelo', () => {
    const grande = serie('2026-12-10', [1500, 3]);
    expect(resumoDoGrafico(grande, 'en', 'Peak {n} on {data}; last {ultimo}.')).toBe('Peak 1,500 on Thu, Dec 10; last Fri, Dec 11.');
  });
});

describe('carregarContribuicoes', () => {
  const copia = { atualizadoEm: '2026-12-19T09:21:45.705Z', dias: serie('2026-11-01', [1, 2, 3]) };
  const lerCopia = async () => copia;
  const remoto = { atualizadoEm: '2026-12-20T09:20:00.000Z', dias: serie('2026-11-02', [4, 5, 6]) };
  const resposta = (corpo: string, status = 200) =>
    new Response(corpo, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('JSON remoto quebrado: cai para a cópia, sem erro no console', async () => {
    const erro = vi.spyOn(console, 'error');
    const aviso = vi.spyOn(console, 'warn');
    const buscar = vi.fn(async () => resposta('{"dias":[{"data":"2026-'));
    const lido = await carregarContribuicoes(buscar, lerCopia);
    expect(buscar).toHaveBeenCalledWith(URL_DAS_CONTRIBUICOES, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(lido).toEqual({ dias: copia.dias, origem: 'copia' });
    expect(erro).not.toHaveBeenCalled();
    expect(aviso).not.toHaveBeenCalled();
  });

  it('remoto fora (rede falha ou HTTP 503) ou fora do formato: cai para a cópia', async () => {
    const falhaDeRede = async () => {
      throw new TypeError('Failed to fetch');
    };
    expect(await carregarContribuicoes(falhaDeRede, lerCopia)).toEqual({ dias: copia.dias, origem: 'copia' });
    expect(await carregarContribuicoes(async () => resposta(JSON.stringify(remoto), 503), lerCopia)).toEqual({
      dias: copia.dias,
      origem: 'copia',
    });
    expect(await carregarContribuicoes(async () => resposta('{"dias":[]}'), lerCopia)).toEqual({ dias: copia.dias, origem: 'copia' });
  });

  it('remoto que não responde no prazo: cai para a cópia', async () => {
    const parado = (_url: string, opcoes: { signal: AbortSignal }) =>
      new Promise<Response>((_, rejeitar) => {
        opcoes.signal.addEventListener('abort', () => rejeitar(new DOMException('prazo', 'AbortError')));
      });
    expect(await carregarContribuicoes(parado, lerCopia, 20)).toEqual({ dias: copia.dias, origem: 'copia' });
  });

  it('remoto válido: usa o remoto e nem lê a cópia', async () => {
    const ler = vi.fn(lerCopia);
    expect(await carregarContribuicoes(async () => resposta(JSON.stringify(remoto)), ler)).toEqual({
      dias: remoto.dias,
      origem: 'remoto',
    });
    expect(ler).not.toHaveBeenCalled();
  });

  it('remoto fora e cópia inválida ou que não carrega: null, sem erro no console', async () => {
    const erro = vi.spyOn(console, 'error');
    expect(await carregarContribuicoes(async () => resposta('', 503), async () => ({}))).toBeNull();
    const naoCarrega = async () => {
      throw new TypeError('Failed to fetch');
    };
    expect(await carregarContribuicoes(async () => resposta('', 503), naoCarrega)).toBeNull();
    expect(erro).not.toHaveBeenCalled();
  });
});
