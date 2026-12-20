import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizarContribuicoes, URL_DAS_CONTRIBUICOES } from '../src/dados/contribuicoes.ts';

/**
 * Antes do build: grava em `src/dados/snapshot/contribuicoes.json` a cópia do JSON de contribuições do perfil, a
 * reserva do capítulo Números quando o remoto não chega no navegador. Se a busca falhar (rede, HTTP, corpo que não
 * é JSON ou fora do formato), mantém a cópia anterior, avisa o que falhou e por quê e sai com 0, desde que a cópia
 * anterior passe por `normalizarContribuicoes`. Sem cópia anterior, ou com uma que não serve (truncada, fora do
 * formato), não há o que manter: sai com 1. `CONTRIBUICOES_URL` troca a origem e `CONTRIBUICOES_SNAPSHOT` o arquivo
 * da cópia (para provar a queda).
 */
const raiz = fileURLToPath(new URL('..', import.meta.url));
const destino = process.env.CONTRIBUICOES_SNAPSHOT ?? join(raiz, 'src', 'dados', 'snapshot', 'contribuicoes.json');
const origem = process.env.CONTRIBUICOES_URL ?? URL_DAS_CONTRIBUICOES;
const PRAZO_MS = 10_000;
const nome = relative(raiz, destino).replaceAll('\\', '/');

function formatar(atualizadoEm, dias) {
  const linhas = dias.map((dia) => `    { "data": "${dia.data}", "n": ${dia.n} }`);
  return `{\n  "atualizadoEm": ${JSON.stringify(atualizadoEm)},\n  "dias": [\n${linhas.join(',\n')}\n  ]\n}\n`;
}

function descreverAnterior() {
  if (!existsSync(destino)) return { descricao: null, invalida: null };
  let anterior;
  try {
    anterior = JSON.parse(readFileSync(destino, 'utf8'));
  } catch {
    return { descricao: null, invalida: 'o arquivo não é JSON legível' };
  }
  if (!normalizarContribuicoes(anterior)) {
    return { descricao: null, invalida: 'fora do formato { atualizadoEm, dias: [{ data: "AAAA-MM-DD", n: inteiro >= 0 }] } com dias consecutivos' };
  }
  return {
    descricao: typeof anterior.atualizadoEm === 'string' ? `atualizada em ${anterior.atualizadoEm}` : 'sem data de atualização',
    invalida: null,
  };
}

function manter(motivo) {
  const { descricao: anterior, invalida } = descreverAnterior();
  if (invalida !== null) {
    console.error(`atualizar-snapshot: a cópia anterior em ${nome} não serve (${invalida}) e o JSON de ${origem} não serviu: ${motivo}. O build precisa de uma cópia válida.`);
    process.exit(1);
  }
  if (anterior === null) {
    console.error(`atualizar-snapshot: sem cópia anterior em ${nome} e o JSON de ${origem} não serviu: ${motivo}. O build precisa de uma cópia.`);
    process.exit(1);
  }
  console.warn(`atualizar-snapshot: mantida a cópia anterior de ${nome} (${anterior}); o JSON de ${origem} não serviu: ${motivo}.`);
  process.exit(0);
}

let resposta;
try {
  resposta = await fetch(origem, { signal: AbortSignal.timeout(PRAZO_MS) });
} catch (erro) {
  const causa = erro?.cause?.code ?? erro?.cause?.message ?? erro?.message ?? String(erro);
  manter(erro?.name === 'TimeoutError' ? `sem resposta em ${PRAZO_MS / 1000} s` : `falha de rede (${causa})`);
}
if (!resposta.ok) manter(`respondeu HTTP ${resposta.status}`);

let json;
try {
  json = JSON.parse(await resposta.text());
} catch (erro) {
  manter(`o corpo não é JSON válido (${erro instanceof Error ? erro.message : String(erro)})`);
}
const dias = normalizarContribuicoes(json);
if (!dias) manter('fora do formato { atualizadoEm, dias: [{ data: "AAAA-MM-DD", n: inteiro >= 0 }] } com dias consecutivos');

const atualizadoEm = typeof json.atualizadoEm === 'string' ? json.atualizadoEm : new Date().toISOString();
const conteudo = formatar(atualizadoEm, dias);
const atual = existsSync(destino) ? readFileSync(destino, 'utf8') : '';
if (conteudo === atual) {
  console.log(`atualizar-snapshot: ${nome} já está em dia (${dias.length} dias, ${dias[0].data} a ${dias[dias.length - 1].data}).`);
} else {
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, conteudo);
  console.log(`atualizar-snapshot: ${nome} regravada com ${dias.length} dias (${dias[0].data} a ${dias[dias.length - 1].data}), atualizadoEm ${atualizadoEm}.`);
}
