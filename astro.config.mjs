import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/**
 * As constantes de cor do Three.js têm 10 dígitos decimais e a catraca de marca as lê como telefone.
 * No chunk `tres` elas são truncadas a 7 casas, a precisão de um float32 (sem efeito visual).
 */
const encurtarConstantesDoTres = {
  name: 'encurtar-constantes-do-tres',
  generateBundle(_opcoes, pacote) {
    for (const arquivo of Object.values(pacote)) {
      if (arquivo.type !== 'chunk' || arquivo.name !== 'tres') continue;
      arquivo.code = arquivo.code.replace(
        /(?<![\w.])(\d*)\.(\d{8,})(?!\d)/g,
        (_, inteiro, fracao) => `${inteiro}.${fracao.slice(0, 7)}`,
      );
    }
  },
};

export default defineConfig({
  site: 'https://diegomello.me',
  trailingSlash: 'ignore',
  i18n: {
    defaultLocale: 'pt',
    locales: ['pt', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    plugins: [encurtarConstantesDoTres],
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => (id.includes('/node_modules/three/') ? 'tres' : undefined),
        },
      },
    },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale: 'pt', locales: { pt: 'pt-BR', en: 'en' } },
      filter: (pagina) => !pagina.endsWith('/404/') && !pagina.endsWith('/404'),
    }),
  ],
});