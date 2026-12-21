# diegomello.me

[English](README.en.md)

Portfólio de Diego Mello, Tech Lead: uma constelação 3D que vira o Rio de Janeiro e uma sala, com páginas de caso, números reais e um chat que responde sobre a carreira. Site estático em Astro e Three.js, em português e em inglês.

**Ao vivo:** [diegomello.me](https://diegomello.me) · [diegomello.me/en](https://diegomello.me/en)

![Abertura do site: a constelação 3D de projetos e tecnologias ao lado do nome](docs/readme/capa.webp)

## O que tem no site

| Capítulo | O que é |
|---|---|
| Início | Constelação 3D de projetos e tecnologias, com as provas de carreira. |
| Firjan | Liderança técnica, design system e esteira de entrega. |
| Trajetória | A carreira, de suporte de infraestrutura a Tech Lead. |
| Bit | Projeto pessoal, que criei e opero sozinho: bot no WhatsApp e no Discord, API, gateway, serviço de mídia e site. Diagrama 3D da arquitetura. |
| Harness | O modelo de trabalho: regras numa fonte única, hooks que barram o que não pode passar, skills e subagentes. Publicado como template MIT. |
| Números | Os números vivos do Bit e o gráfico de contribuições do GitHub, dia a dia. |
| De volta | A câmera sai da constelação e desce até o Rio de Janeiro, sobre texturas da NASA. |
| Casa | A sala em 3D, com 9 modelos; clique em cada personagem para abrir a ficha. |
| Contato | E-mail, LinkedIn, GitHub, currículo e o chat. |

Firjan, Trajetória, Bit e Harness também têm página própria (`/firjan`, `/trajetoria`, `/bit`, `/harness`).

![Capítulo Bit com o diagrama 3D da arquitetura](docs/readme/capitulo-bit.webp)

![A sala em 3D: mesa de trabalho, sofá e gatos](docs/readme/sala.webp)

## Engenharia

### 3D com Three.js

- Cada capítulo é um módulo carregado sob demanda (`src/tres/capitulos/registro.ts`) e monta pelo peso da rolagem: só monta o que está perto do alvo da rolagem.
- O preparo pesado começa antes: a sala (9 modelos) baixa quando o leitor chega aos números, dois capítulos antes.
- Três níveis de qualidade: `alto` (com bloom), `medio` (sem bloom) e `estatico` (só o HTML). O nível inicial sai dos sinais do aparelho; com poucos núcleos ou 2 GB de memória o início é `medio`. Se a mediana dos últimos 90 quadros cai abaixo de 27 fps, o nível desce. Nunca sobe.
- Sem WebGL, com `prefers-reduced-motion` ou com economia de dados, o site fica no nível `estatico`: o conteúdo completo, sem canvas.
- O laço de quadros não aloca: buffers e janelas de amostra são criados uma vez.

![Mergulho sobre o Rio de Janeiro, com texturas da NASA](docs/readme/mergulho-rio.webp)

### Rolagem com paradas

- **Toque e teclado:** encaixe nativo do navegador (`scroll-snap`), com um marcador por parada, medido da geometria da página e refeito quando ela muda de tamanho.
- **Roda e trackpad:** passo determinístico. Uma roda, ou um gesto de trackpad, é uma parada (150 ms de silêncio separam os gestos, 4 px de delta são ruído). O encaixe nativo do Chrome devolvia ao ponto de partida todo gesto menor que a metade do intervalo.
- **Faixas livres:** onde a leitura pede rolagem contínua (a lista de fichas da sala, no celular e em janela estreita), a roda é nativa até a borda; na borda vale o passo para a parada vizinha. Nessa janela, a primeira roda desliga o encaixe até o próximo toque; sem isso o encaixe devolvia a página à entrada da faixa.
- **Portão da sala:** o mergulho segura a página na última parada até a sala terminar de carregar. Roda, tecla e toque para a frente contam como intenção; o portão abre depois de cerca de 10 s de insistência.
- **Corte sob o clarão:** a troca do mergulho para a sala acontece sob um clarão, sem salto de câmera.
- **Modo digitação:** no celular, com o teclado aberto, as alturas das seções congelam e a medição é suspensa, para a página não pular quando a janela encolhe.

### Chat com Claude

O campo "Pergunte sobre a minha carreira" chama `POST /portfolio/perguntas` na API do Bit (NestJS, código privado), que consulta o Claude.

- Entrada de até 280 caracteres e 4 linhas; histórico de no máximo 4 turnos.
- Limites no servidor: 3 perguntas por minuto e 15 por dia por IP, 300 por dia no total e teto de gasto de US$ 1 por dia.
- Guarda de saída antes de devolver a resposta.
- O site não guarda o texto da pergunta, e o aviso sobre isso aparece junto do campo.
- Passou do limite: aviso ao lado do campo. API fora do ar ou sem resposta em 35 s: o chat dá lugar ao e-mail.
- Uma chave (`CHAT_LIGADO`, em `src/dados/api.ts`) desliga o chat sem tocar em mais nada.

![Chat respondendo (resposta simulada na captura, para não gastar a cota)](docs/readme/chat.webp)

A resposta na captura acima é simulada.

### Números vivos

`GET /portfolio/numeros` devolve seis campos (comandos, grupos, lançamentos na economia, itens colecionados, sugestões e a data). O site lê com prazo de 4 s; se falhar, mantém os valores do build, sem erro na tela. O gráfico de contribuições vem do perfil público do GitHub, com uma cópia gravada no build (`scripts/atualizar-snapshot.mjs`) como reserva.

### Orçamento de bytes

`scripts/check-orcamento.mjs` mede o `dist/` em bytes gzip e quebra o build se um teto estoura:

| Medida | Teto | No último build |
|---|---|---|
| Primeira tela (HTML, CSS e fontes) | 100 000 | 96 460 |
| JS inicial | 30 000 | 12 571 |
| Núcleo 3D | 200 000 | 168 893 |
| Cada capítulo 3D | 40 000 | o maior, a sala: 25 615 |

### Catracas de build

- **Marca e privacidade** (`scripts/check-marca.mjs`): varre todo arquivo publicável, inclusive o `dist/`, atrás de termos proibidos, telefone brasileiro, metadados em imagem (EXIF, XMP, ICC) e texto dentro de PDF. A lista de termos não está no repositório: vem do segredo `MARCA_TERMOS` do Actions e, localmente, de `.marca-termos.local`, fora do git.
- **Glifos** (`scripts/check-glifos.mjs`): todo caractere visível das páginas tem de existir nas fontes recortadas. As poucas quedas aceitas estão listadas com o motivo.
- Cabeçalhos de segurança e CSP restritiva em `public/staticwebapp.config.json`.

### PT e EN

Português padrão e inglês em `/en`, com conteúdo tipado (`src/conteudo/pt.ts`, `en.ts`) e um spec de completude que reprova texto sem par em inglês ou copiado do português. Sitemap com as duas línguas.

## Pilha

Astro 7 (estático, TypeScript estrito), Three.js 0.187, sharp, Vitest 5. Fontes Archivo e JetBrains Mono, recortadas para os caracteres usados. Hospedagem no Azure Static Web Apps; publicação pelo GitHub Actions.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/pages` | Rotas em português e em `/en`: home e as quatro páginas de caso. |
| `src/layouts`, `src/componentes` | Layouts e seções em Astro. |
| `src/content/casos` | Texto dos estudos de caso, em Markdown, por idioma. |
| `src/conteudo` | Textos e tipos do site (PT e EN). |
| `src/dados` | Contrato com a API, chat, números vivos e contribuições. |
| `src/tres/nucleo` | Palco, rolagem, paradas, qualidade, montagem e portão da sala. |
| `src/tres/capitulos` | Uma cena 3D por capítulo. |
| `src/tres/particulas`, `src/tres/sala` | Constelação em partículas e a sala. |
| `scripts` | Catracas de build, preparo de fotos e recorte de fontes. |
| `public` | Modelos 3D, texturas, fontes, imagens de prévia e configuração do Azure. |
| `docs` | Registro de licenças e as imagens deste README. |

## Rodar localmente

Precisa de Node 24 e npm.

```
npm ci
npm run dev
```

O site abre em `http://localhost:4321`. O chat e os números vivos dependem da API do Bit, que só aceita a origem publicada: localmente o chat fica oculto e os números ficam com os valores do build.

```
npm run typecheck   # astro check
npm run test        # vitest
npm run build       # snapshot, astro check, astro build e as catracas
npm run preview     # serve o dist
```

O `npm run build` exige a lista de termos da catraca de marca (`MARCA_TERMOS` ou `.marca-termos.local`) e acessa a internet para atualizar o snapshot de contribuições. Sem a lista, use `npm run dev`.

## Testes

Vitest sobre a lógica pura: paradas e roda, rolagem, montagem, qualidade, portão da sala, clarão, modo digitação, contrato da API, conteúdo PT e EN, catracas de build. São 39 arquivos de teste e cerca de 420 casos (contagem de `it` e `test` no código). A tela se confere no navegador, não em spec.

## Publicação

`.github/workflows/publicar.yml`, a cada push na `master` (ou manual):

1. checkout e Node 24, com cache do npm;
2. `npm ci`;
3. `npm run build`, com `MARCA_TERMOS` vindo do segredo: snapshot de contribuições, `astro check`, `astro build` e as catracas de marca, orçamento e glifos;
4. upload do `dist/` ao Azure Static Web Apps, sem novo build.

Uma catraca vermelha derruba a publicação.

## Créditos

- **Modelos 3D da sala** (`public/modelos`): gerados por mim no Tripo AI e otimizados com glTF-Transform. Os termos do serviço permitem o uso e não exigem crédito.
- **Texturas da Terra** (`public/texturas`): NASA Earth Observatory (Blue Marble e Black Marble). Crédito no capítulo do mergulho.
- **Fontes:** Archivo e JetBrains Mono, sob a SIL Open Font License (`scripts/fontes/originais`).
- **Three.js:** licença MIT.

Detalhes e links de origem em [`docs/licencas.md`](docs/licencas.md).

O código é MIT ([`LICENSE`](LICENSE)). Textos, fotos e modelos 3D do site não estão licenciados: são de Diego Mello, todos os direitos reservados.

## Autor

Diego Mello, Tech Lead no Rio de Janeiro.
[diegomello.me](https://diegomello.me) · [LinkedIn](https://www.linkedin.com/in/diegofemello/) · [GitHub](https://github.com/diegofemello)

![Site no celular, capítulo Bit](docs/readme/celular-bit.webp)
