import { afterEach, describe, expect, it, vi } from 'vitest';
import { numeroCurto } from './formato';
import { buscarNumeros } from './numeros';
import { perguntar, prepararHistorico } from './perguntas';
import {
  LIMITE_DA_PERGUNTA_NA_TELA,
  MAX_CARACTERES_DA_PERGUNTA,
  MAX_CARACTERES_DO_TURNO,
  MAX_LINHAS_DA_PERGUNTA,
  MAX_TURNOS,
  type NumerosDoPortfolio,
  type TurnoDoHistorico,
} from './api';

const BASE = 'https://api.exemplo.test';

const NUMEROS: NumerosDoPortfolio = {
  comandos: 367,
  grupos: 49,
  lancamentosEconomia: 1_038_759,
  itensColecionados: 324_000,
  sugestoes: 4377,
  atualizadoEm: '2026-12-18T12:00:00.000Z',
};

function resposta(status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('buscarNumeros', () => {
  it('devolve os números quando a API responde com as 6 chaves', async () => {
    const fetchFalso = vi.fn(async (_url: string, _init?: RequestInit) => resposta(200, NUMEROS));
    vi.stubGlobal('fetch', fetchFalso);
    expect(await buscarNumeros(BASE)).toEqual(NUMEROS);
    expect(fetchFalso.mock.calls[0]?.[0]).toBe(`${BASE}/portfolio/numeros`);
  });

  it('devolve null em 500 mesmo com as 6 chaves válidas', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(500, NUMEROS)));
    expect(await buscarNumeros(BASE)).toBeNull();
  });

  it('devolve null quando atualizadoEm não é texto', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(200, { ...NUMEROS, atualizadoEm: 20261218 })));
    expect(await buscarNumeros(BASE)).toBeNull();
  });

  it('devolve null em erro de rede', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('rede'))));
    expect(await buscarNumeros(BASE)).toBeNull();
  });

  it('devolve null com chave faltando', async () => {
    const { sugestoes: _fora, ...sem } = NUMEROS;
    vi.stubGlobal('fetch', vi.fn(async () => resposta(200, sem)));
    expect(await buscarNumeros(BASE)).toBeNull();
  });

  it('devolve null com chave sobrando', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(200, { ...NUMEROS, usuariosAtivos: 1200 })));
    expect(await buscarNumeros(BASE)).toBeNull();
  });

  it('devolve null com valor que não é número', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(200, { ...NUMEROS, grupos: '49' })));
    expect(await buscarNumeros(BASE)).toBeNull();
  });

  it('devolve null ao estourar 4 s', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_ok, falha) => {
            init?.signal?.addEventListener('abort', () => falha(new DOMException('abortado', 'AbortError')));
          }),
      ),
    );
    const pendente = buscarNumeros(BASE);
    await vi.advanceTimersByTimeAsync(4001);
    expect(await pendente).toBeNull();
  });

  it('devolve null quando o sinal externo aborta', async () => {
    const controle = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_ok, falha) => {
            init?.signal?.addEventListener('abort', () => falha(new DOMException('abortado', 'AbortError')));
          }),
      ),
    );
    const pendente = buscarNumeros(BASE, controle.signal);
    controle.abort();
    expect(await pendente).toBeNull();
  });
});

describe('perguntar', () => {
  const entrada = { pergunta: 'Onde você trabalha?', idioma: 'pt' as const };

  it('devolve a resposta em 200 e envia o corpo esperado', async () => {
    const fetchFalso = vi.fn(async (_url: string, _init?: RequestInit) => resposta(200, { resposta: 'Na Firjan.' }));
    vi.stubGlobal('fetch', fetchFalso);
    expect(await perguntar(BASE, entrada)).toEqual({ tipo: 'resposta', texto: 'Na Firjan.' });
    const chamada = fetchFalso.mock.calls[0];
    expect(chamada?.[0]).toBe(`${BASE}/portfolio/perguntas`);
    expect(chamada?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(chamada?.[1]?.body))).toEqual({ pergunta: 'Onde você trabalha?', idioma: 'pt', historico: [] });
  });

  it('devolve limite em 429', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(429, {})));
    expect(await perguntar(BASE, entrada)).toEqual({ tipo: 'limite' });
  });

  it('devolve indisponivel em 503 mesmo com o campo resposta no corpo', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(503, { resposta: 'x' })));
    expect(await perguntar(BASE, entrada)).toEqual({ tipo: 'indisponivel' });
  });

  it('envia o histórico preparado: sem turno do site no começo e com cada texto cortado', async () => {
    const fetchFalso = vi.fn(async (_url: string, _init?: RequestInit) => resposta(200, { resposta: 'ok' }));
    vi.stubGlobal('fetch', fetchFalso);
    const historico: TurnoDoHistorico[] = [
      { papel: 'site', texto: 'a' },
      { papel: 'visitante', texto: 'b' },
      { papel: 'site', texto: 'c'.repeat(2_000) },
    ];
    await perguntar(BASE, { ...entrada, historico });
    const corpo = JSON.parse(String(fetchFalso.mock.calls[0]?.[1]?.body));
    expect(corpo.historico).toEqual([
      { papel: 'visitante', texto: 'b' },
      { papel: 'site', texto: 'c'.repeat(700) },
    ]);
  });

  it('espera além do pior caso do servidor (30 s) e aborta aos 35 s', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_ok, falha) => {
            init?.signal?.addEventListener('abort', () => falha(new DOMException('abortado', 'AbortError')));
          }),
      ),
    );
    let resolvido = false;
    const pendente = perguntar(BASE, entrada).then((resultado) => {
      resolvido = true;
      return resultado;
    });
    await vi.advanceTimersByTimeAsync(30_001);
    expect(resolvido).toBe(false);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await pendente).toEqual({ tipo: 'indisponivel' });
  });

  it('devolve indisponivel em erro de rede', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('rede'))));
    expect(await perguntar(BASE, entrada)).toEqual({ tipo: 'indisponivel' });
  });

  it('devolve indisponivel em 200 sem o campo resposta', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(200, { outra: 1 })));
    expect(await perguntar(BASE, entrada)).toEqual({ tipo: 'indisponivel' });
  });

  it('devolve invalida em 400', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resposta(400, { motivo: 'entrada_invalida', detalhe: 'x' })));
    expect(await perguntar(BASE, entrada)).toEqual({ tipo: 'invalida' });
  });
});

describe('prepararHistorico', () => {
  const turno = (papel: TurnoDoHistorico['papel'], texto: string): TurnoDoHistorico => ({ papel, texto });

  it('espelha os limites do servidor: pergunta de 280 em 4 linhas, 4 turnos, turno do visitante 280 e do site 700', () => {
    expect(MAX_CARACTERES_DA_PERGUNTA).toBe(280);
    expect(MAX_LINHAS_DA_PERGUNTA).toBe(4);
    expect(MAX_TURNOS).toBe(4);
    expect(MAX_CARACTERES_DO_TURNO).toEqual({ visitante: 280, site: 700 });
    expect(LIMITE_DA_PERGUNTA_NA_TELA).toBe(280);
  });

  it('mantém só os 4 últimos turnos', () => {
    const todos: TurnoDoHistorico[] = [];
    for (let i = 0; i < 5; i++) todos.push(turno('visitante', `p${i}`), turno('site', `r${i}`));
    const saida = prepararHistorico(todos);
    expect(saida).toHaveLength(4);
    expect(saida[0]).toEqual(turno('visitante', 'p3'));
    expect(saida[3]).toEqual(turno('site', 'r4'));
  });

  it('descarta turnos do site no começo, para o primeiro ser do visitante', () => {
    const saida = prepararHistorico([turno('site', 'a'), turno('visitante', 'b'), turno('site', 'c')]);
    expect(saida).toEqual([turno('visitante', 'b'), turno('site', 'c')]);
  });

  it('o corte dos 4 que cai num turno do site recua até o visitante seguinte', () => {
    const todos: TurnoDoHistorico[] = [];
    for (let i = 0; i < 2; i++) todos.push(turno('visitante', `p${i}`), turno('site', `r${i}`));
    todos.push(turno('visitante', 'p2'));
    expect(prepararHistorico(todos)).toEqual([turno('visitante', 'p1'), turno('site', 'r1'), turno('visitante', 'p2')]);
  });

  it('corta as respostas do site em 700 caracteres e as perguntas do visitante em 280', () => {
    const longo = 'x'.repeat(2_000);
    const saida = prepararHistorico([turno('visitante', longo), turno('site', longo)]);
    expect(saida[0]?.texto).toHaveLength(280);
    expect(saida[1]?.texto).toHaveLength(700);
  });

  it('devolve lista vazia sem turnos do visitante', () => {
    expect(prepararHistorico([turno('site', 'a')])).toEqual([]);
  });
});

describe('numeroCurto', () => {
  it.each([
    [1_034_567, 'pt', '1 milhão'],
    [1_999_999, 'pt', '1 milhão'],
    [1_999_999, 'en', '1 million'],
    [320_999, 'pt', '320 mil'],
    [320_999, 'en', '320K'],
    [2_500_000, 'pt', '2 milhões'],
    [320_412, 'pt', '320 mil'],
    [4288, 'pt', '4.288'],
    [367, 'pt', '367'],
    [1_034_567, 'en', '1 million'],
    [2_500_000, 'en', '2 million'],
    [320_412, 'en', '320K'],
    [4288, 'en', '4,288'],
    [367, 'en', '367'],
  ] as const)('%i em %s vira %s', (n, idioma, esperado) => {
    expect(numeroCurto(n, idioma)).toBe(esperado);
  });
});
