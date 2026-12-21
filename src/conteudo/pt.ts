import { LIMITE_DA_PERGUNTA_NA_TELA } from '../dados/api';
import type { Conteudo } from './tipos';

export const conteudo: Conteudo = {
  meta: {
    titulo: 'Tech Lead',
    descricao:
      'Diego Mello, desenvolvedor full stack no Rio de Janeiro. Na Firjan, de analista desenvolvedor a Tech Lead. Criou o Bit, projeto pessoal com + de mil usuários ativos.',
    idioma: 'Português',
    previaAlt: {
      home: 'Constelação de pontos coloridos, com rótulos de projetos e tecnologias, ao lado do nome Diego Mello.',
      bit: 'Blocos 3D coloridos ligados por linhas, com placas de WhatsApp, Discord, RabbitMQ, API, gateway, media, MongoDB e PWA.',
      harness: 'Nuvem de partículas azuladas à esquerda e verdes à direita, separadas por uma coluna de pontos brancos.',
      firjan: 'Grade de partículas em três faixas de cor: azul, roxo e dourado.',
      trajetoria: 'Linha ondulada de partículas douradas sobre fundo escuro.',
    },
    pular: 'Pular para o conteúdo',
  },
  abertura: {
    nome: 'Diego Mello',
    cargo: 'Tech Lead e desenvolvedor full stack',
    local: 'Rio de Janeiro',
    resumo:
      'Na Firjan desde julho de 2021, de analista desenvolvedor a Tech Lead. Como projeto pessoal, criei e opero sozinho o Bit: uma comunidade com jogos e economia virtual no WhatsApp, no Discord e na web.',
    provas: [
      {
        destaque: 'Firjan, desde jul 2021',
        texto: 'de analista desenvolvedor a Tech Lead: arquitetura, code review e um design system com 137 componentes',
      },
      {
        destaque: 'Em tecnologia desde 2015',
        texto: 'do suporte de infraestrutura ao desenvolvimento; MBA em Data Science pela USP/Esalq',
      },
      {
        destaque: 'Bit, projeto pessoal',
        texto: '+ de mil usuários ativos e 1 milhão de lançamentos na economia',
      },
    ],
    curriculo: 'Baixar currículo (PDF)',
    curriculoCurto: 'Currículo',
    contato: 'Falar comigo',
  },
  capitulos: {
    abertura: {
      rotulo: 'Início',
      titulo: 'Diego Mello',
      texto: 'Tech Lead e desenvolvedor full stack no Rio de Janeiro.',
    },
    bit: {
      rotulo: 'Bit',
      titulo: 'Um projeto pessoal, no ar desde 2022.',
      texto:
        'O Bit nasceu em 2022 como bot em grupos de WhatsApp, ganhou um site em 2024 e hoje também atende no Discord. Os membros colecionam cards e itens, cumprem missões, entram em raids, disputam leilões e jogam dezenas de minigames, com a mesma moeda e o mesmo inventário no grupo e no site. Cada mensagem vai do gateway direto à API em NestJS, que decide; a resposta volta ao grupo pelas filas do RabbitMQ e, quando é imagem, o serviço de media a desenha.',
      verTudo: 'Estudo de caso completo',
    },
    harness: {
      rotulo: 'Harness',
      titulo: 'Erro recorrente vira trava de máquina.',
      texto:
        'O Bit nasceu escrito à mão. Com o projeto grande, montei um workflow de agentes sobre o Claude Code para seguir evoluindo sozinho com qualidade: regras numa fonte única, hooks que barram o que não pode passar, skills por domínio e subagentes que implementam, revisam e conferem a tela. Nada é dado como pronto sem a saída do teste ou a prova no navegador. O modelo virou o harness-claude, um template público com licença MIT.',
      verTudo: 'Por dentro do harness',
    },
    firjan: {
      rotulo: 'Firjan',
      titulo: 'Liderança técnica, do design ao deploy.',
      texto:
        'Na Firjan desde julho de 2021, de analista desenvolvedor a Tech Lead no núcleo de desenvolvimento avançado: diretrizes de arquitetura, qualidade e segurança, code review e microsserviços em Node e .NET 8 com front-ends em Angular. Criei o design system da Firjan, com 137 componentes, dos tokens do Figma ao Storybook. A esteira roda no Azure DevOps, com Terraform e Kubernetes no AKS. A plataforma de IA da Firjan, com Claude e MCP, foi trabalho conjunto.',
      verTudo: 'Os projetos na Firjan',
    },
    numeros: {
      rotulo: 'Números',
      titulo: 'Um ano, dia a dia.',
      texto:
        'Tudo o que entrou no GitHub desde 2014, com os repositórios privados na conta, e o último ano contado dia a dia.',
    },
    trajetoria: {
      rotulo: 'Trajetória',
      titulo: 'De suporte de infraestrutura a Tech Lead.',
      texto:
        'Comecei em 2015 no suporte de infraestrutura, com sistemas aeroportuários. Me formei em Análise e Desenvolvimento de Sistemas e entrei na Firjan em julho de 2021, como analista desenvolvedor. Hoje sou Tech Lead.',
      verTudo: 'A trajetória completa',
    },
    mergulho: {
      rotulo: 'De volta',
      titulo: 'De volta para casa.',
      texto: 'Saindo da constelação, o caminho termina no Rio de Janeiro, onde eu moro.',
      credito: 'Imagens da Terra: NASA',
      leitura: { local: 'Rio de Janeiro', coordenadas: '−22,91° / −43,17°', altitude: 'altitude', unidade: 'km' },
    },
    sala: {
      rotulo: 'Casa',
      titulo: 'Do outro lado da tela.',
      texto: 'Rio de Janeiro, à noite. Clique em quem está na sala para conhecer.',
    },
    contato: {
      rotulo: 'Contato',
      titulo: 'Vamos conversar.',
      texto: 'Respondo por e-mail e pelo LinkedIn. O currículo completo está em PDF.',
    },
  },
  caso: {
    topo: 'Ver o portfólio completo',
    fimTexto: 'Este é um capítulo do meu portfólio.',
    fimBotao: 'Ver o portfólio completo: carreira, projetos e o mergulho até o Rio',
    outros: 'Outros estudos de caso',
  },
  numeros: {
    bit: [
      { chave: 'lancamentosEconomia', valor: 1_053_582, rotulo: 'lançamentos na economia' },
      { chave: 'itensColecionados', valor: 324_000, rotulo: 'itens já colecionados' },
      { valor: '+ de mil', rotulo: 'usuários ativos' },
      { chave: 'comandos', valor: 410, rotulo: 'comandos no ar' },
      { chave: 'grupos', valor: 49, rotulo: 'grupos com o Bit hoje' },
      { chave: 'sugestoes', valor: 4413, rotulo: 'sugestões da comunidade' },
    ],
    github: [
      { valor: '13,5 mil', rotulo: 'contribuições desde 2014' },
      { valor: '5,4 mil', rotulo: 'nos últimos 12 meses' },
      { diasDoGrafico: true, rotulo: 'dias com contribuição no gráfico' },
      { valor: '72', rotulo: 'repositórios, privados incluídos' },
      { valor: '96', rotulo: 'dias seguidos, o recorde' },
    ],
    resumoDoGrafico: 'Maior dia do gráfico: {n} contribuições, em {data}. Último dia registrado: {ultimo}.',
  },
  outrosProjetos: {
    titulo: 'Outros projetos',
    tituloDoCaso: 'Projetos pessoais',
    itens: [
      {
        nome: 'BIT Studio',
        linha: 'Rig 2D do mascote do Bit em SVG, com poses, expressões e exportação para Lottie.',
        pilha: ['Angular', 'SVG', 'Lottie'],
        href: 'https://github.com/diegofemello/bit-studio',
      },
      {
        nome: 'Alexa com Claude',
        linha: 'Skill pessoal da Alexa que conversa com o Claude e transforma pedidos de voz em issues do GitHub.',
        pilha: ['Node.js', 'AWS Lambda', 'API da Anthropic'],
        href: 'https://github.com/diegofemello/alexa-claude',
      },
      {
        nome: 'Servidor MCP de WhatsApp',
        linha: 'Feito no Q Developer Quest do TDC 2025: dá ao Amazon Q CLI e ao GitHub Copilot uma ferramenta de envio de mensagem.',
        pilha: ['Node.js', 'MCP', 'Vitest'],
        href: 'https://github.com/diegofemello/mcp-server-whatsapp',
      },
      {
        nome: 'ThreeAngGame',
        linha: 'Jogo 3D multiplayer no navegador, com física e posições sincronizadas em tempo real (2022).',
        pilha: ['Angular', 'Three.js', 'WebSocket'],
        href: 'https://github.com/diegofemello/ThreeAngGame',
      },
    ],
  },
  trajetoria: {
    linhaDoTempo: {
      titulo: 'Linha do tempo',
      faixas: { trabalho: 'Trabalho', formacao: 'Formação', projetos: 'Projetos' },
      atual: 'atual',
      hoje: 'hoje',
      ate: 'até',
    },
    certificacoesRotulo: 'Certificações',
    certificacoes: [
      'Microsoft Azure Fundamentals (AZ-900)',
      'ITIL 4 Foundation',
      'Scrum Foundation Professional',
      'Claude 101 (Anthropic)',
      'Web Designer Developer',
    ],
  },
  sala: {
    abrir: 'ver foto ampliada',
    fechar: 'Fechar',
    carrossel: {
      rotulo: 'carrossel',
      foto: 'foto',
      anterior: 'Foto anterior',
      proxima: 'Próxima foto',
      irPara: 'Ir para a foto {n}',
      contador: 'foto {atual} de {total}',
      quantidade: '{n} fotos',
    },
    fichas: {
      diego: {
        nome: 'Diego',
        papel: 'eu',
        frase: 'Desenvolvedor no Rio de Janeiro, em tecnologia desde 2015.',
        fotos: [
          { src: '/fotos/diego.webp', largura: 711, altura: 889, alt: 'Diego, de camisa xadrez azul e paletó, numa selfie no banco de trás de um carro' },
        ],
        revisadaPeloDono: true,
      },
      luelen: {
        nome: 'Luelen',
        papel: 'companheira',
        frase: 'Minha companheira.',
        fotos: [{ src: '/fotos/luelen.webp', largura: 711, altura: 948, alt: 'Luelen sorrindo numa praia à noite, com o mar ao fundo.' }],
        revisadaPeloDono: true,
      },
      olaf: {
        nome: 'Olaf',
        papel: 'o siamês claro · 9 anos',
        frase: 'O mais velho da casa. Dorme na mesa e disputa espaço com o teclado.',
        fotos: [
          { src: '/fotos/olaf.webp', largura: 565, altura: 706, alt: 'Olaf, siamês, deitado numa colcha estampada com estrelas-do-mar' },
          { src: '/fotos/olaf-2.webp', largura: 438, altura: 548, alt: 'Olaf deitado, olhando para o alto' },
        ],
        revisadaPeloDono: true,
      },
      sol: {
        nome: 'Sol',
        papel: 'a siamesa escura · 2 anos',
        frase: 'Pequena e de personalidade forte. Ninguém decide nada por ela.',
        fotos: [
          { src: '/fotos/sol.webp', largura: 711, altura: 889, alt: 'Sol, siamesa de rosto escuro e coleira rosa, olhando para o lado' },
          { src: '/fotos/sol-2.webp', largura: 675, altura: 844, alt: 'Sol deitada num travesseiro cinza, sobre um lençol listrado' },
        ],
        revisadaPeloDono: true,
      },
      sunny: {
        nome: 'Sunny',
        papel: 'o laranja · 2 anos',
        frase: 'Gosta de gente por perto e não perde a bolinha de vista.',
        fotos: [
          { src: '/fotos/sunny.webp', largura: 711, altura: 889, alt: 'Sunny, gato laranja e branco, olhando pela janela com tela de proteção' },
          { src: '/fotos/sunny-2.webp', largura: 533, altura: 666, alt: 'Sunny de óculos escuros' },
        ],
        revisadaPeloDono: true,
      },
      'pietro-leo': {
        nome: 'Pietro e Leo',
        papel: 'os gatos da Luelen',
        frase: 'Dois gatos pretos de olho amarelo.',
        fotos: [
          {
            src: '/fotos/pietro-leo.webp',
            largura: 800,
            altura: 600,
            alt: 'Pietro e Leo, dois gatos pretos de olhos amarelos, deitados lado a lado no piso.',
          },
        ],
        revisadaPeloDono: true,
      },
      zed: {
        nome: 'Zed',
        papel: 'em memória',
        frase: 'Viveu comigo por mais de dez anos. Partiu em dezembro de 2024.',
        fotos: [
          {
            src: '/fotos/zed.webp',
            largura: 800,
            altura: 600,
            alt: 'Zed, siamesa de rosto escuro e coleira com guizo, abraçada a um tigre de pelúcia.',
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
    curriculoRotulo: 'Currículo (PDF)',
  },
  chat: {
    aviso: 'Sua pergunta vai à Anthropic só para gerar a resposta; este site não guarda o texto.',
    campo: 'Pergunte sobre a minha carreira',
    enviar: 'Perguntar',
    enviando: 'Respondendo',
    indisponivel: 'O chat está fora do ar agora. O e-mail continua funcionando.',
    limite: 'Você chegou ao limite de perguntas por agora. Tente mais tarde ou escreva para diegofemello@hotmail.com.',
    invalida: `Não consegui enviar essa pergunta. Tente reescrever, com até ${LIMITE_DA_PERGUNTA_NA_TELA} caracteres.`,
  },
  naoEncontrada: {
    titulo: 'Página não encontrada',
    texto: 'Este endereço não existe ou mudou de lugar.',
    voltar: 'Voltar ao início',
  },
  revisao: { dono: true },
};
