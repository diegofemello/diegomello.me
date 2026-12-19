import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Recorta as fontes do site a partir dos originais OFL em `scripts/fontes/originais/` e grava em
 * `public/fontes/`, mais a cobertura (cmap das fontes recortadas) em `scripts/fontes/cobertura.json`.
 * Ferramenta fora do repositório: `uvx --from "fonttools[woff]"` (defina UVX com o caminho do uvx, se preciso).
 */
const raiz = fileURLToPath(new URL('../..', import.meta.url));
const originais = join(raiz, 'scripts', 'fontes', 'originais');
const saida = join(raiz, 'public', 'fontes');
const UVX = process.env.UVX ?? 'uvx';

export const FAIXA = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x2013, 0x2014],
  [0x2018, 0x2019],
  [0x201c, 0x201d],
  [0x2022, 0x2022],
  [0x2026, 0x2026],
  [0x2190, 0x2190],
  [0x2192, 0x2192],
  [0x2212, 0x2212],
  [0x20bf, 0x20bf],
];
const UNICODES = FAIXA.map(([a, b]) => (a === b ? `U+${a.toString(16)}` : `U+${a.toString(16)}-${b.toString(16)}`)).join(',');

const ARCHIVO = 'archivo-latin-wdth-normal.woff2';
const MONO_400 = 'jetbrains-mono-latin-400-normal.woff2';
const MONO_500 = 'jetbrains-mono-latin-500-normal.woff2';

function ferramenta(programa, argumentos) {
  const r = spawnSync(UVX, ['--from', 'fonttools[woff]', programa, ...argumentos], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${programa} ${argumentos.join(' ')} falhou (${r.status}): ${r.stderr}`);
  return r.stdout;
}

function cmap(arquivo, temporaria) {
  const xml = join(temporaria, `${Date.now()}-${Math.random().toString(16).slice(2)}.ttx`);
  ferramenta('fonttools', ['ttx', '-t', 'cmap', '-o', xml, arquivo]);
  const codigos = new Set();
  for (const m of readFileSync(xml, 'utf8').matchAll(/<map code="0x([0-9a-f]+)"/gi)) codigos.add(parseInt(m[1], 16));
  return [...codigos].sort((a, b) => a - b);
}

const temporaria = mkdtempSync(join(tmpdir(), 'fontes-'));
mkdirSync(saida, { recursive: true });

const instanciada = join(temporaria, 'archivo-instanciada.ttf');
ferramenta('fonttools', [
  'varLib.instancer',
  join(originais, ARCHIVO),
  'wght=400:800',
  'wdth=100:125',
  '--output',
  instanciada,
]);
ferramenta('pyftsubset', [instanciada, `--unicodes=${UNICODES}`, '--flavor=woff2', `--output-file=${join(saida, ARCHIVO)}`]);
for (const nome of [MONO_400, MONO_500]) {
  ferramenta('pyftsubset', [join(originais, nome), `--unicodes=${UNICODES}`, '--flavor=woff2', `--output-file=${join(saida, nome)}`]);
}

const pedidos = FAIXA.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
const fontes = {};
for (const nome of [ARCHIVO, MONO_400, MONO_500]) {
  const doOriginal = new Set(cmap(join(originais, nome), temporaria));
  fontes[`fontes/${nome}`] = {
    bytesOriginal: statSync(join(originais, nome)).size,
    bytesRecortada: statSync(join(saida, nome)).size,
    pedidosAusentesNoOriginal: pedidos.filter((c) => !doOriginal.has(c)),
    codepoints: cmap(join(saida, nome), temporaria),
  };
}
const cobertura = {
  geradoPor: 'scripts/fontes/recortar.mjs',
  archivo: 'wght=400:800, wdth=100:125 (varLib.instancer), depois pyftsubset para woff2',
  faixaPedida: UNICODES,
  fontes,
};
writeFileSync(join(raiz, 'scripts', 'fontes', 'cobertura.json'), `${JSON.stringify(cobertura, null, 1)}\n`);
for (const [nome, dados] of Object.entries(fontes)) {
  console.log(`${nome}: ${dados.bytesOriginal} -> ${dados.bytesRecortada} bytes, ${dados.codepoints.length} codepoints`);
}
