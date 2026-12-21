import { LIMITE_DA_PERGUNTA_NA_TELA } from '../dados/api';
import type { Conteudo } from './tipos';

export const conteudo: Conteudo = {
  meta: {
    titulo: 'Tech Lead',
    descricao:
      'Diego Mello, full-stack developer in Rio de Janeiro. At Firjan, from developer analyst to Tech Lead. He built Bit, a personal project with 1,000+ active users.',
    idioma: 'English',
    previaAlt: {
      home: 'Constellation of colored dots, with labels for projects and technologies, next to the name Diego Mello.',
      bit: 'Colored 3D blocks joined by lines, with labels for WhatsApp, Discord, RabbitMQ, API, gateway, media, MongoDB and PWA.',
      harness: 'Cloud of bluish particles on the left and green ones on the right, split by a column of white dots.',
      firjan: 'Grid of particles in three color bands: blue, purple and gold.',
      trajetoria: 'Wavy line of golden particles on a dark background.',
    },
    pular: 'Skip to content',
  },
  abertura: {
    nome: 'Diego Mello',
    cargo: 'Tech Lead and full-stack developer',
    local: 'Rio de Janeiro, Brazil',
    resumo:
      'At Firjan since July 2021, from developer analyst to Tech Lead. As a personal project, I built Bit and run it on my own: a community with games and a virtual economy on WhatsApp, Discord and the web.',
    provas: [
      {
        destaque: 'Firjan, since Jul 2021',
        texto: 'from developer analyst to Tech Lead: architecture, code review and a design system with 137 components',
      },
      {
        destaque: 'In tech since 2015',
        texto: 'from infrastructure support to development; MBA in Data Science from USP/Esalq',
      },
      {
        destaque: 'Bit, a personal project',
        texto: '1,000+ active users and 1 million ledger entries',
      },
    ],
    curriculo: 'Download résumé (PDF, in Portuguese)',
    curriculoCurto: 'Résumé (PT)',
    contato: 'Get in touch',
  },
  capitulos: {
    abertura: {
      rotulo: 'Home',
      titulo: 'Diego Mello',
      texto: 'Tech Lead and full-stack developer in Rio de Janeiro.',
    },
    bit: {
      rotulo: 'Bit',
      titulo: 'A personal project, live since 2022.',
      texto:
        'Bit started in 2022 as a bot in WhatsApp groups, got a website in 2024 and now runs on Discord too. Members collect cards and items, complete missions, join raids, bid in auctions and play dozens of minigames, with the same currency and the same inventory in the group and on the site. Each message goes from the gateway straight to the NestJS API, which decides; the reply travels back to the group through RabbitMQ queues and, when it is an image, the media service draws it.',
      verTudo: 'Full case study',
    },
    harness: {
      rotulo: 'Harness',
      titulo: 'Recurring mistakes become machine-enforced guards.',
      texto:
        'Bit started out written by hand. Once the project grew large, I built an agent workflow on top of Claude Code so I could keep evolving it alone without losing quality: rules in a single source, hooks that block what must not get through, skills for each domain and subagents that implement, review and check the screen. Nothing counts as done without the test output or proof in the browser. The setup became harness-claude, a public template under the MIT license.',
      verTudo: 'Inside the harness',
    },
    firjan: {
      rotulo: 'Firjan',
      titulo: 'Technical leadership, from design to deploy.',
      texto:
        'At Firjan since July 2021, from developer analyst to Tech Lead in the advanced development unit: architecture, quality and security guidelines, code review, and microservices in Node and .NET 8 with Angular front ends. I created the Firjan design system, with 137 components, from Figma tokens to Storybook. The pipeline runs on Azure DevOps, with Terraform and Kubernetes on AKS. The Firjan AI platform, with Claude and MCP, was a joint effort.',
      verTudo: 'The work at Firjan',
    },
    numeros: {
      rotulo: 'Numbers',
      titulo: 'A year, day by day.',
      texto:
        'Everything that went into GitHub since 2014, private repositories included, and the last year counted day by day.',
    },
    trajetoria: {
      rotulo: 'Career',
      titulo: 'From infrastructure support to Tech Lead.',
      texto:
        'I started in 2015 in infrastructure support, working with airport systems. I earned a degree in Systems Analysis and Development and joined Firjan in July 2021 as a developer analyst. Today I am a Tech Lead.',
      verTudo: 'The full career path',
    },
    mergulho: {
      rotulo: 'The way back',
      titulo: 'Back home.',
      texto: 'Leaving the constellation, the path ends in Rio de Janeiro, where I live.',
      credito: 'Earth imagery: NASA',
      leitura: { local: 'Rio de Janeiro', coordenadas: '−22.91° / −43.17°', altitude: 'altitude', unidade: 'km' },
    },
    sala: {
      rotulo: 'At home',
      titulo: 'On the other side of the screen.',
      texto: 'Rio de Janeiro, at night. Click on whoever is in the room to meet them.',
    },
    contato: {
      rotulo: 'Contact',
      titulo: 'Let’s talk.',
      texto: 'I answer by email and on LinkedIn. The full résumé is a PDF, in Portuguese.',
    },
  },
  caso: {
    topo: 'See the full portfolio',
    fimTexto: 'This is one chapter of my portfolio.',
    fimBotao: 'See the full portfolio: career, projects and the dive down to Rio',
    outros: 'Other case studies',
  },
  numeros: {
    bit: [
      { chave: 'lancamentosEconomia', valor: 1_053_582, rotulo: 'ledger entries' },
      { chave: 'itensColecionados', valor: 324_000, rotulo: 'items already collected' },
      { valor: '1,000+', rotulo: 'active users' },
      { chave: 'comandos', valor: 410, rotulo: 'commands live' },
      { chave: 'grupos', valor: 49, rotulo: 'groups with Bit today' },
      { chave: 'sugestoes', valor: 4413, rotulo: 'community suggestions' },
    ],
    github: [
      { valor: '13,500', rotulo: 'contributions since 2014' },
      { valor: '5,400', rotulo: 'in the last 12 months' },
      { diasDoGrafico: true, rotulo: 'days with contributions in the chart' },
      { valor: '72', rotulo: 'repositories, private ones included' },
      { valor: '96', rotulo: 'days in a row, the longest streak' },
    ],
    resumoDoGrafico: 'Busiest day in the chart: {n} contributions, on {data}. Latest day recorded: {ultimo}.',
  },
  outrosProjetos: {
    titulo: 'Other projects',
    tituloDoCaso: 'Personal projects',
    itens: [
      {
        nome: 'BIT Studio',
        linha: 'A 2D rig of the Bit mascot in SVG, with poses, expressions and Lottie export.',
        pilha: ['Angular', 'SVG', 'Lottie'],
        href: 'https://github.com/diegofemello/bit-studio',
      },
      {
        nome: 'Alexa with Claude',
        linha: 'A personal Alexa skill that talks to Claude and turns voice requests into GitHub issues.',
        pilha: ['Node.js', 'AWS Lambda', 'Anthropic API'],
        href: 'https://github.com/diegofemello/alexa-claude',
      },
      {
        nome: 'WhatsApp MCP server',
        linha: 'Built at the TDC 2025 Q Developer Quest: gives Amazon Q CLI and GitHub Copilot a tool to send messages.',
        pilha: ['Node.js', 'MCP', 'Vitest'],
        href: 'https://github.com/diegofemello/mcp-server-whatsapp',
      },
      {
        nome: 'ThreeAngGame',
        linha: 'A multiplayer 3D game in the browser, with physics and positions synced in real time (2022).',
        pilha: ['Angular', 'Three.js', 'WebSocket'],
        href: 'https://github.com/diegofemello/ThreeAngGame',
      },
    ],
  },
  trajetoria: {
    linhaDoTempo: {
      titulo: 'Timeline',
      faixas: { trabalho: 'Work', formacao: 'Education', projetos: 'Projects' },
      atual: 'current',
      hoje: 'today',
      ate: 'to',
    },
    certificacoesRotulo: 'Certifications',
    certificacoes: [
      'Microsoft Azure Fundamentals (AZ-900)',
      'ITIL 4 Foundation',
      'Scrum Foundation Professional',
      'Claude 101 (Anthropic)',
      'Web Designer Developer',
    ],
  },
  sala: {
    abrir: 'view larger photo',
    fechar: 'Close',
    carrossel: {
      rotulo: 'carousel',
      foto: 'photo',
      anterior: 'Previous photo',
      proxima: 'Next photo',
      irPara: 'Go to photo {n}',
      contador: 'photo {atual} of {total}',
      quantidade: '{n} photos',
    },
    fichas: {
      diego: {
        nome: 'Diego',
        papel: 'me',
        frase: 'Developer in Rio de Janeiro, working in tech since 2015.',
        fotos: [
          { src: '/fotos/diego.webp', largura: 711, altura: 889, alt: 'Diego, in a blue plaid shirt and blazer, in a selfie in the back seat of a car' },
        ],
        revisadaPeloDono: true,
      },
      luelen: {
        nome: 'Luelen',
        papel: 'partner',
        frase: 'My partner.',
        fotos: [{ src: '/fotos/luelen.webp', largura: 711, altura: 948, alt: 'Luelen smiling on a beach at night, with the sea behind her.' }],
        revisadaPeloDono: true,
      },
      olaf: {
        nome: 'Olaf',
        papel: 'the light Siamese · 9 years old',
        frase: 'The oldest in the house. Sleeps on the desk and fights the keyboard for space.',
        fotos: [
          { src: '/fotos/olaf.webp', largura: 565, altura: 706, alt: 'Olaf, a Siamese cat, lying on a bedspread printed with starfish' },
          { src: '/fotos/olaf-2.webp', largura: 438, altura: 548, alt: 'Olaf lying down, looking up' },
        ],
        revisadaPeloDono: true,
      },
      sol: {
        nome: 'Sol',
        papel: 'the dark Siamese · 2 years old',
        frase: 'Small, with a strong personality. Nobody decides anything for her.',
        fotos: [
          { src: '/fotos/sol.webp', largura: 711, altura: 889, alt: 'Sol, a dark-faced Siamese cat in a pink collar, looking to the side' },
          { src: '/fotos/sol-2.webp', largura: 675, altura: 844, alt: 'Sol lying on a gray pillow, on a striped sheet' },
        ],
        revisadaPeloDono: true,
      },
      sunny: {
        nome: 'Sunny',
        papel: 'the orange one · 2 years old',
        frase: 'Likes having people around and never loses sight of the ball.',
        fotos: [
          { src: '/fotos/sunny.webp', largura: 711, altura: 889, alt: 'Sunny, an orange and white cat, looking out a window with a safety net' },
          { src: '/fotos/sunny-2.webp', largura: 533, altura: 666, alt: 'Sunny wearing sunglasses' },
        ],
        revisadaPeloDono: true,
      },
      'pietro-leo': {
        nome: 'Pietro and Leo',
        papel: "Luelen's cats",
        frase: 'Two black cats with yellow eyes.',
        fotos: [
          {
            src: '/fotos/pietro-leo.webp',
            largura: 800,
            altura: 600,
            alt: 'Pietro and Leo, two black cats with yellow eyes, lying side by side on the floor.',
          },
        ],
        revisadaPeloDono: true,
      },
      zed: {
        nome: 'Zed',
        papel: 'in memory',
        frase: 'Lived with me for more than ten years. Passed away in December 2024.',
        fotos: [
          {
            src: '/fotos/zed.webp',
            largura: 800,
            altura: 600,
            alt: 'Zed, a dark-faced Siamese with a belled collar, hugging a stuffed tiger.',
          },
        ],
        revisadaPeloDono: true,
      },
    },
  },
  contato: {
    email: 'diegofemello@hotmail.com',
    linkedin: 'https://www.linkedin.com/in/diegofemello/',
    github: 'https://github.com/diegofemello',
    curriculo: '/curriculo-diego-mello.pdf',
    curriculoRotulo: 'Résumé (PDF, in Portuguese)',
  },
  chat: {
    aviso: 'Your question goes to Anthropic only to generate the answer; this site does not keep the text.',
    campo: 'Ask about my career',
    enviar: 'Ask',
    enviando: 'Answering',
    indisponivel: 'The chat is down right now. Email still works.',
    limite: "You've reached the question limit for now. Try again later or write to diegofemello@hotmail.com.",
    invalida: `I could not send that question. Try rewording it, up to ${LIMITE_DA_PERGUNTA_NA_TELA} characters.`,
  },
  naoEncontrada: {
    titulo: 'Page not found',
    texto: 'This address does not exist or has moved.',
    voltar: 'Back to the home page',
  },
  revisao: { dono: true },
};
