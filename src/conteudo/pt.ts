import { LIMITE_DA_PERGUNTA_NA_TELA } from '../dados/api';
import type { Conteudo } from './tipos';

export const conteudo: Conteudo = {
  meta: {
    titulo: 'Tech Lead',
    descricao:
      'Diego Mello, Tech Lead e desenvolvedor full stack no Rio de Janeiro. Criou e opera sozinho o Bit, comunidade com jogos e economia virtual e + de mil usuários ativos.',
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
      'Tech Lead no núcleo de desenvolvimento avançado da Firjan desde 2021. Fora dela, criei e opero sozinho o Bit: uma comunidade com jogos e economia virtual no WhatsApp, no Discord e na web.',
    provas: [
      {
        destaque: 'Tech Lead na Firjan',
        texto: 'desde 2021: arquitetura, code review e um design system com 137 componentes',
      },
      {
        destaque: 'Bit, criado e operado sozinho',
        texto: '+ de mil usuários ativos e 1 milhão de lançamentos na economia',
      },
      {
        destaque: 'Em tecnologia desde 2015',
        texto: 'MBA em Data Science pela USP/Esalq e pós em Cloud Computing',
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
      titulo: 'Um produto real, no ar, feito sozinho.',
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
        'Tech Lead no núcleo de desenvolvimento avançado desde 2021: diretrizes de arquitetura, qualidade e segurança, code review e microsserviços em Node e .NET 8 com front-ends em Angular. Criei o design system da Firjan, com 137 componentes, dos tokens do Figma ao Storybook. A esteira roda no Azure DevOps, com Terraform e Kubernetes no AKS. A plataforma de IA da Firjan, com Claude e MCP, foi trabalho conjunto.',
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
        'Comecei em 2015 no suporte de infraestrutura, com sistemas aeroportuários. Me formei em Análise e Desenvolvimento de Sistemas, passei a desenvolver e estou na Firjan desde julho de 2021, como Tech Lead e desenvolvedor full stack.',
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
      texto: 'Rio de Janeiro, à noite. A Luelen, minha companheira, e os gatos da família; escolha alguém para conhecer.',
    },
    contato: {
      rotulo: 'Contato',
      titulo: 'Vamos conversar.',
      texto: 'Respondo por e-mail e pelo LinkedIn. O currículo completo está em PDF.',
    },
  },
  numeros: {
    bit: [
      { chave: 'lancamentosEconomia', valor: 1_038_759, rotulo: 'lançamentos na economia' },
      { chave: 'itensColecionados', valor: 324_000, rotulo: 'itens já colecionados' },
      { valor: '+ de mil', rotulo: 'usuários ativos' },
      { chave: 'comandos', valor: 367, rotulo: 'comandos no ar' },
      { chave: 'grupos', valor: 49, rotulo: 'grupos com o Bit hoje' },
      { chave: 'sugestoes', valor: 4377, rotulo: 'sugestões da comunidade' },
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
  trajetoria: {
    marcos: [
      { ano: '2015', texto: 'Suporte e infraestrutura na Randstad, com sistemas aeroportuários' },
      { ano: '2018', texto: 'Graduação em Análise e Desenvolvimento de Sistemas, Estácio' },
      { ano: '2021', texto: 'Pós em Cloud Computing; analista na Eco Sistemas e Tech Lead na Firjan' },
      { ano: '2022', texto: 'Nasce o Bit, em grupos de WhatsApp' },
      { ano: '2023', texto: 'MBA em Data Science e Analytics, USP/Esalq' },
      { ano: '2024', texto: 'O site do Bit, com a mesma economia do bot' },
      { ano: '2025', texto: 'Sugestões da comunidade avaliadas e priorizadas com IA' },
      { ano: '2026', texto: 'O Bit chega ao Discord e o harness-claude vira público' },
    ],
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
        frase:
          'Tech Lead na Firjan de dia, o Bit à noite, quase sempre com o Olaf dormindo na mesa.',
        fotos: [
          { src: '/fotos/diego.webp', largura: 711, altura: 889, alt: 'Diego, de camisa xadrez azul e paletó, numa selfie no banco de trás de um carro' },
        ],
        revisadaPeloDono: true,
      },
      luelen: {
        nome: 'Luelen',
        papel: 'minha companheira',
        frase: 'Minha companheira na vida, e mãe do Pietro e do Leo.',
        fotos: [{ src: '/fotos/luelen.webp', largura: 711, altura: 948, alt: 'Luelen sorrindo numa praia à noite, com o mar ao fundo.' }],
        revisadaPeloDono: true,
      },
      olaf: {
        nome: 'Olaf',
        papel: 'o siamês claro · 9 anos',
        frase:
          'Meu companheiro e o mais velho da casa. Muito carinhoso, vive disputando a minha atenção com o teclado.',
        fotos: [
          { src: '/fotos/olaf.webp', largura: 565, altura: 706, alt: 'Olaf, siamês, deitado numa colcha estampada com estrelas-do-mar' },
          { src: '/fotos/olaf-2.webp', largura: 438, altura: 548, alt: 'Olaf deitado, olhando para o alto' },
        ],
        revisadaPeloDono: true,
      },
      sol: {
        nome: 'Sol',
        papel: 'a siamesa escura · 2 anos',
        frase: 'Minha princesinha, mas está mais para princesa Xena: personalidade forte, e ninguém a segura.',
        fotos: [
          { src: '/fotos/sol.webp', largura: 711, altura: 889, alt: 'Sol, siamesa de rosto escuro e coleira rosa, olhando para o lado' },
          { src: '/fotos/sol-2.webp', largura: 675, altura: 844, alt: 'Sol deitada num travesseiro cinza, sobre um lençol listrado' },
        ],
        revisadaPeloDono: true,
      },
      sunny: {
        nome: 'Sunny',
        papel: 'o laranja · 2 anos',
        frase:
          'Brincalhão e muito sociável. Ama gente por perto para brincar e dar carinho, e nunca perde a bolinha de vista.',
        fotos: [
          { src: '/fotos/sunny.webp', largura: 711, altura: 889, alt: 'Sunny, gato laranja e branco, olhando pela janela com tela de proteção' },
          { src: '/fotos/sunny-2.webp', largura: 533, altura: 666, alt: 'Sunny de óculos escuros' },
        ],
        revisadaPeloDono: true,
      },
      'pietro-leo': {
        nome: 'Pietro e Leo',
        papel: 'os gatos da Luelen',
        frase: 'São da Luelen, mas também são meus filhos.',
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
        frase: 'Minha gatinha. Ficou comigo por mais de dez anos e partiu em dezembro de 2024. Nunca esquecerei.',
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
