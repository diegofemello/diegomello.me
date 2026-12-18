import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CASOS } from './conteudo/ids';

/**
 * Estudos de caso, um arquivo por idioma: `src/content/casos/<idioma>/<CasoId>.md` (id `pt/bit`).
 * `resumo` vira a meta description; `ficha` é a lista curta de fatos ao lado do texto, com rótulos
 * no idioma do arquivo; `href` opcional (URL absoluta ou caminho do site, `/...`) faz do valor um link.
 */
const link = z.union([z.url(), z.string().regex(/^\/(?!\/)/)]);

const casos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/casos' }),
  schema: z.object({
    titulo: z.string().min(1),
    resumo: z.string().min(50).max(160),
    capitulo: z.enum(CASOS),
    ficha: z
      .array(z.object({ rotulo: z.string().min(1), valor: z.string().min(1), href: link.optional() }))
      .min(2)
      .max(5),
  }),
});

export const collections = { casos };
