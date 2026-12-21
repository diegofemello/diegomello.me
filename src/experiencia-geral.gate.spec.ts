import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAPITULOS } from './conteudo/ids';

const raiz = process.cwd();
const caminho = (...partes: string[]) => join(raiz, ...partes);
const ler = (...partes: string[]) => readFileSync(caminho(...partes), 'utf8');

const ORDEM = ['abertura', 'firjan', 'trajetoria', 'bit', 'harness', 'numeros', 'mergulho', 'sala', 'contato'];
const TECH_LEAD_DESDE_2021 = /Tech Lead (na Firjan )?desde (julho de )?2021|Tech Lead (at Firjan )?since (July )?2021/i;
const OUTROS_PROJETOS = ['bit-studio', 'alexa-claude', 'mcp-server-whatsapp', 'ThreeAngGame'];

function textosDoSite(): { arquivo: string; texto: string }[] {
  const arquivos = [
    join('src', 'conteudo', 'pt.ts'),
    join('src', 'conteudo', 'en.ts'),
    'README.md',
    'README.en.md',
    ...['pt', 'en'].flatMap((idioma) =>
      readdirSync(caminho('src', 'content', 'casos', idioma)).map((f) => join('src', 'content', 'casos', idioma, f)),
    ),
  ];
  return arquivos.map((arquivo) => ({ arquivo, texto: ler(arquivo) }));
}

describe('portão da revisão "experiência inteira" (plano 2026-12-21)', () => {
  it('os capítulos seguem a ordem nova', () => {
    expect([...CAPITULOS]).toEqual(ORDEM);
  });

  it('o Home.astro renderiza os capítulos na ordem nova', () => {
    const home = ler('src', 'layouts', 'Home.astro');
    const posicoes = ORDEM.filter((id) => !['abertura', 'sala', 'contato'].includes(id)).map((id) =>
      home.indexOf(`id="${id}"`),
    );
    expect(posicoes.every((p) => p >= 0)).toBe(true);
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
  });

  it('existe a linha do tempo em dados, com a Firjan até hoje', () => {
    const arquivo = caminho('src', 'dados', 'linha-do-tempo.ts');
    expect(existsSync(arquivo)).toBe(true);
    const texto = readFileSync(arquivo, 'utf8');
    expect(texto).toMatch(/Firjan/);
    expect(texto).toMatch(/'hoje'/);
    for (const item of ['Randstad', 'Estácio', 'USP/Esalq', 'Bit', 'harness-claude', 'diegomello.me']) {
      expect(texto).toContain(item);
    }
    expect(texto).not.toContain('Eco Sistemas');
  });

  it('a regra de "Tech Lead desde 2021" reprova a amostra plantada', () => {
    expect(TECH_LEAD_DESDE_2021.test('Tech Lead na Firjan desde julho de 2021')).toBe(true);
    expect(TECH_LEAD_DESDE_2021.test('Tech Lead since July 2021')).toBe(true);
    expect(TECH_LEAD_DESDE_2021.test('Na Firjan desde julho de 2021, hoje como Tech Lead')).toBe(false);
  });

  it('nenhum texto do site diz que é Tech Lead desde 2021', () => {
    const textos = textosDoSite();
    expect(textos.length).toBeGreaterThan(8);
    const comErro = textos.filter(({ texto }) => TECH_LEAD_DESDE_2021.test(texto)).map(({ arquivo }) => arquivo);
    expect(comErro).toEqual([]);
  });

  it('nenhum texto do site cita a Eco Sistemas (decisão do dono, 21/12)', () => {
    const constelacao = join('src', 'dados', 'constelacao.ts');
    const textos = [...textosDoSite(), { arquivo: constelacao, texto: ler(constelacao) }];
    expect(textos.length).toBeGreaterThan(8);
    expect(/Eco Sistemas/i.test('Analista na eco sistemas')).toBe(true);
    const comEco = textos.filter(({ texto }) => /Eco Sistemas/i.test(texto)).map(({ arquivo }) => arquivo);
    expect(comEco).toEqual([]);
  });

  it.each(OUTROS_PROJETOS)('a seção "Outros projetos" linka %s em pt e en', (repo) => {
    for (const idioma of ['pt', 'en']) {
      expect(ler('src', 'conteudo', `${idioma}.ts`)).toContain(`github.com/diegofemello/${repo}`);
    }
  });
});
