import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://diegomello.me',
  trailingSlash: 'ignore',
  i18n: {
    defaultLocale: 'pt',
    locales: ['pt', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  vite: {
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => (id.includes('/node_modules/three/build/') ? 'tres' : undefined),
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