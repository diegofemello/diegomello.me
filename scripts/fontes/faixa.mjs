/**
 * Faixa de caracteres que as fontes do site mantêm. Fonte única de `recortar.mjs`; o `check-glifos.mjs` confere
 * as páginas contra o cmap que o recorte grava em `cobertura.json`.
 */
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

/**
 * Símbolos do Latin-1 que nenhum texto em português ou inglês do site usa e que pesam no `gvar` da Archivo
 * variável. Cada um sai da faixa; para recolocar, tire daqui e rode `npm run fontes`.
 */
export const EXCLUIDOS = [0xa2, 0xa4, 0xa5, 0xa6, 0xa8, 0xaf, 0xb4, 0xb8, 0xac, 0xb6, 0xb9, 0xbc, 0xbd, 0xbe];

/**
 * Features OpenType mantidas: a lista padrão do `pyftsubset`, que o recorte sempre usou, menos `frac`, `dnom` e
 * `numr` (nenhum CSS do site as liga). `tnum`/`pnum` seguem de fora de propósito: o recorte nunca as trouxe, então o
 * `font-variant-numeric: tabular-nums` do CSS não age e a medida dos números é a de sempre; ligá-las alarga os números.
 */
export const FEATURES = ['calt', 'ccmp', 'clig', 'curs', 'kern', 'liga', 'locl', 'mark', 'mkmk', 'rclt', 'rlig', 'rvrn'];

export function codepointsDaFaixa(faixa = FAIXA, excluidos = EXCLUIDOS) {
  const fora = new Set(excluidos);
  return faixa.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)).filter((c) => !fora.has(c));
}

export function unicodesDoPyftsubset(codepoints = codepointsDaFaixa()) {
  return codepoints.map((c) => `U+${c.toString(16)}`).join(',');
}
