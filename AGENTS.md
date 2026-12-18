# diegomello.me - instruções para agentes de IA

Portfólio pessoal de Diego Mello (constelação 3D + páginas de casos), PT padrão e EN em `/en`.
Repositório PÚBLICO: nada de segredo, telefone, e-mail corporativo ou original de foto aqui.

## Pilha

Astro (estático, TS estrito), `@astrojs/sitemap`, three.js, vitest, sharp. Hospedagem: Azure Static
Web Apps (`public/staticwebapp.config.json`).

## Comandos

- `npm run typecheck` - `astro check`.
- `npm run test` - vitest. Passe os arquivos como alvo. `src/portao.gate.spec.ts` é o portão de itens: fica vermelho até todo o conteúdo e o 3D existirem.
- `npm run build` - portão: `astro check`, `astro build` e a catraca de marca (`scripts/check-marca.mjs`) sobre `dist/` e `public/`.

## Regras

- Regras de marca e privacidade: no spec do workspace privado da raiz e no segredo `MARCA_TERMOS` (um termo por linha). Localmente a lista vem de `.marca-termos.local`, fora do git. Nunca escrever os literais aqui, em teste ou em commit; nos testes use termos fictícios.
- A catraca também barra telefone brasileiro e imagem com metadados (EXIF/XMP/ICC). Fotos entram já reencodadas e sem EXIF.
- Zero comentário em `.html`, `.css` e na marcação/estilo de `.astro`; em `.ts`, só documentação de contrato. Sem `as unknown as` e sem `!` de não-nulo.
- `package.json` e lock só mudam por decisão explícita; dependências do projeto já estão todas instaladas.
- `public/robots.txt` e o `X-Robots-Tag` do `staticwebapp.config.json` são provisórios (noindex) até a liberação final.