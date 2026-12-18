function campo(objeto: unknown, chave: string): unknown {
  if (typeof objeto !== 'object' || objeto === null) return undefined;
  return Reflect.get(objeto, chave);
}

function conteudoDe(modulo: unknown): unknown {
  return campo(modulo, 'conteudo') ?? campo(modulo, 'default');
}

/**
 * Lê `conteudo.sala.fichas[id].revisadaPeloDono` de um módulo importado.
 * Módulo ou ficha ausente conta como não revisada.
 */
export function fichaRevisada(modulo: unknown, id: string): boolean {
  const ficha = campo(campo(campo(conteudoDe(modulo), 'sala'), 'fichas'), id);
  return campo(ficha, 'revisadaPeloDono') === true;
}

/** Lê `conteudo.revisao.dono` de um módulo importado. */
export function donoRevisouEn(modulo: unknown): boolean {
  return campo(campo(conteudoDe(modulo), 'revisao'), 'dono') === true;
}

/** Conta palavras do corpo de um markdown, sem o frontmatter. */
export function contarPalavras(markdown: string): number {
  const corpo = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  return corpo.split(/\s+/).filter((p) => p.length > 0).length;
}
