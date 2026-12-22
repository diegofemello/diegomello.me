---
titulo: 'Bit: um projeto pessoal no ar, feito e operado sozinho'
resumo: 'Como o Bit funciona: gateway, API em NestJS, filas no RabbitMQ, MongoDB, livro-razão imutável e + de mil usuários ativos.'
capitulo: bit
ficha:
  - rotulo: Papel
    valor: Criador e único desenvolvedor
  - rotulo: Período
    valor: 2022 – hoje
  - rotulo: Onde roda
    valor: WhatsApp, Discord e web
  - rotulo: Pilha
    valor: NestJS, RabbitMQ, MongoDB, Angular, Ionic
  - rotulo: No GitHub
    valor: diegofemello/bit
    href: https://github.com/diegofemello/bit
---

O Bit é uma comunidade que vive em grupos de WhatsApp e continua num site. Nasceu em 2022 como bot, ganhou o site em 2024 e hoje também atende no Discord. Os membros colecionam cards e itens, cumprem missões, entram em raids, disputam leilões e jogam dezenas de minigames. A moeda, o ₿BC, e o inventário são os mesmos no grupo e no site.

É um projeto pessoal, fora do trabalho na Firjan, que criei e opero sozinho. Ele nasceu escrito à mão, comando por comando; os agentes de IA entraram depois, com o projeto já grande, e o [harness](/harness) conta como. O código é privado. Aqui ficam o problema, a arquitetura, as decisões e os números.

## O problema

No Bit, um item vale moeda e a moeda compra coisas. Por isso, cada comando que paga, cobra ou troca mexe no saldo de alguém, ao mesmo tempo em dezenas de grupos e no site. A mensagem chega quando o membro manda, inclusive no meio de um deploy. Um clique duplo não pode pagar duas vezes, e uma queda no meio do caminho não pode sumir com o que já foi pago.

## Arquitetura

<figure>
  <a href="/diagramas/bit-arquitetura.svg">
    <img src="/diagramas/bit-arquitetura.svg" width="880" height="520" loading="lazy" decoding="async" alt="Diagrama isométrico da arquitetura do Bit. WhatsApp, com 49 grupos, e Discord entram pelo gateway, em NestJS, que guarda as sessões e entrega cada mensagem direto à API. A API, com 433 comandos, usa o MongoDB, em 3 bancos, pede as imagens ao media, que desenha em canvas, atualiza ao vivo o PWA, em Angular e Ionic, e manda as respostas de volta ao gateway pelas filas do RabbitMQ, com fila de mensagens mortas." />
  </a>
</figure>

O Bit é feito de quatro serviços:

- **gateway**, em NestJS com Baileys: mantém as sessões do WhatsApp e do Discord, entrega cada mensagem à API e executa o que a API manda de volta pelo RabbitMQ.
- **API**, em NestJS com MongoDB: o domínio, a economia, os jogos e os <span data-numero="comandos">410</span> comandos do bot; atende o site por REST e WebSocket.
- **media**, em NestJS com node-canvas: desenha as imagens que o bot manda, como cards, rankings e perfis.
- **PWA**, em Angular 22 sem Zone.js e Ionic: o site, com jogos, coleção, loja, leilões, raids e perfil.

Quem decide é a API; o gateway faz a ponte com o WhatsApp e o Discord e entrega cada mensagem à API direto, por TCP. O que a API manda fazer de volta, como responder no grupo, vai por filas duráveis no RabbitMQ e espera lá se o gateway reiniciar. O que falha de vez vai para uma fila de mensagens mortas, de onde pode ser reprocessado. E o desenho das imagens fica num serviço à parte, isolado do domínio.

Os dados ficam em três bancos MongoDB: o principal, um de runtime e um só para as sessões de jogo.

## Decisões que o membro não vê

**A economia tem um livro-razão imutável.** Cada lançamento guarda o valor, o motivo e a origem, e nenhum é apagado.

**A trava dos prêmios é durável.** Ela sobrevive a uma queda do processo no meio do pagamento, então nem um clique duplo nem um reinício pagam o mesmo prêmio duas vezes.

**As camadas só importam para baixo.** Uma catraca barra qualquer import novo na direção errada. Os quatro repositórios estão com zero ciclo de import, e outra catraca impede que voltem a ter.

**Todo log se explica.** Os quatro serviços mandam telemetria para o Application Insights, e cada log de aviso ou erro diz o que falhou, onde (comando, grupo e usuário pseudonimizado) e por quê, sem precisar abrir o código.

**O backend sobe antes do site.** O deploy é automatizado e segue sempre essa ordem, para que o site nunca chame uma rota que ainda não existe. Os testes que rodam numa mudança são calculados pelo grafo de dependências, inclusive entre repositórios.

**Celular primeiro.** Nenhuma tela é dada como pronta antes de ser conferida no navegador a 390 px de largura, e os componentes vêm de um design system próprio. As listagens são paginadas no servidor e os jogos são desenhados em canvas.

**Segurança e privacidade.** Login com JWT e refresh token, papéis checados no servidor, dados pessoais pseudonimizados e uma exclusão de conta que respeita o que precisa ficar, como os rankings e o razão da economia.

## Feito com a comunidade

Boa parte do que entra no Bit vem dos membros. Uma sugestão chega pelo grupo ou pelo site, com texto e print. A IA lê, acha duplicatas e avalia a viabilidade; as viáveis entram numa fila por impacto; a entrega sai no changelog e o autor é avisado. Das <span data-numero="sugestoes">4.413</span> sugestões recebidas, mais de 2 mil já viraram correção ou novidade.

## Como evolui e é operado hoje

Com o projeto grande, montei um workflow de agentes sobre o Claude Code para seguir evoluindo sozinho com qualidade: um `AGENTS.md` como fonte única de regras, hooks que transformam erro recorrente em bloqueio de máquina, skills por domínio e subagentes que implementam, revisam e conferem a tela. Nenhuma entrega é dada como pronta sem a saída do teste ou a prova no navegador. Os quatro serviços somam 6 mil commits e 4,3 mil arquivos de teste.

Para operar, uso um agente com mais de 150 ferramentas sobre a API, via MCP, com permissão por papel: ler o estado de produção, cuidar das sugestões, publicar o changelog, criar eventos. O mesmo agente atende por voz, numa skill pessoal da Alexa.

## Em números

Hoje, o Bit está em <span data-numero="grupos">49</span> grupos, com + de mil usuários ativos e <span data-numero="comandos">410</span> comandos no ar. A economia soma <span data-numero="lancamentosEconomia">1 milhão</span> de lançamentos, os membros têm <span data-numero="itensColecionados">324 mil</span> itens já colecionados e a comunidade já mandou <span data-numero="sugestoes">4.413</span> sugestões.

## O que aprendi

Num produto com economia, o que mais pesa não está nas telas. O razão imutável e a trava durável permitem a um membro confiar que o ₿BC dele continua lá amanhã.

Como opero o Bit sozinho, uma entrega só termina com log que explica a falha, deploy em ordem fixa e tela conferida no celular. É isso que permite manter quatro serviços no ar e ouvir a comunidade.
