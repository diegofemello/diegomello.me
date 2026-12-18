---
titulo: 'Firjan: liderança técnica, do design ao deploy'
resumo: 'Tech Lead na Firjan desde 2021: arquitetura, code review, um design system com 137 componentes, esteira no Azure DevOps com Terraform e AKS, e IA no time.'
capitulo: firjan
ficha:
  - rotulo: Cargo
    valor: Tech Lead e desenvolvedor full stack
  - rotulo: Desde
    valor: julho de 2021
  - rotulo: Onde
    valor: Núcleo de desenvolvimento avançado, Rio de Janeiro
  - rotulo: Pilha
    valor: Node, NestJS, .NET 8, Angular, Ionic, Azure
---

Estou na Firjan desde julho de 2021, como Tech Lead e desenvolvedor full stack no núcleo de desenvolvimento avançado. O trabalho atravessa a entrega inteira: definir como os sistemas são desenhados, revisar o código que entra, criar a base visual das telas e cuidar da esteira, do commit ao deploy no Azure.

Como são sistemas internos, este texto fala de arquitetura, ferramentas e do meu papel, sem nomes de sistemas e sem telas.

## Arquitetura e qualidade

Defino as diretrizes de arquitetura, design, qualidade e segurança do núcleo e conduzo o code review. Os serviços são microsserviços em Node com NestJS e em .NET 8, com APIs REST, mensageria e integrações entre sistemas. Os front-ends são em Angular com Ionic, para PWA e mobile.

Segurança e performance fazem parte das diretrizes: autenticação com JWT e OAuth2, rate limit e camadas de cache.

## Um design system com 137 componentes

Criei a biblioteca de componentes da Firjan: 137 componentes organizados em atomic design. Com essa organização, cada peça maior é composta das menores, e uma mudança num componente básico chega a tudo que o usa.

Os tokens de design são sincronizados com o Figma, então o design e o código partem da mesma fonte. A documentação mora no Storybook, onde cada componente pode ser visto isolado, fora de qualquer tela. E a entrega é dupla: em Angular, para as aplicações do núcleo, e em Web Components, que funcionam em qualquer página, com ou sem framework.

## A esteira e a infraestrutura

A esteira roda no Azure DevOps: pipelines de build, teste e deploy, inclusive as esteiras dos portais em Drupal. A infraestrutura é descrita em Terraform, com Docker e Kubernetes no AKS, e os serviços usam App Service, Storage, Cosmos DB, Redis e Application Insights.

Descrever a infraestrutura em Terraform faz dela código: versionada, revisável e reproduzível como o resto. Observabilidade e gestão de conformidade também fazem parte da esteira.

## IA no time

Levo IA para o dia a dia do time: Claude no desenvolvimento, agentes e servidores MCP, OCR de documentos e a adoção de harness de IA, a mesma ideia que publiquei no [harness-claude](/harness). A plataforma de IA da Firjan, com Claude e MCP, foi trabalho conjunto do time.

## O que liga as partes

Diretriz, code review, componente e pipeline são formas diferentes do mesmo trabalho: decidir um padrão uma vez e fazê-lo valer em toda entrega. A diretriz diz o que precisa ser verdade, o review confere, o design system entrega pronto o que se repete e a esteira leva ao ar do mesmo jeito todas as vezes.
