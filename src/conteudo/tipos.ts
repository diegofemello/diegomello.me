import type { Faixa } from '../dados/linha-do-tempo';
import type { CapituloId, CasoId, FichaId } from './ids';

/** Afirmação curta da primeira tela: um destaque e o complemento. */
export interface Prova {
  destaque: string;
  texto: string;
}

/** `verTudo` é o rótulo do link para o estudo de caso; só os capítulos com página própria o têm. */
export interface Capitulo {
  rotulo: string;
  titulo: string;
  texto: string;
  verTudo?: string;
  credito?: string;
  leitura?: LeituraDaDescida;
}

/** Texto decorativo da descida (coordenadas fixas do centro da cidade, altitude viva): rótulos por idioma. */
export interface LeituraDaDescida {
  local: string;
  coordenadas: string;
  altitude: string;
  unidade: string;
}

/** Número fixo: o texto é escrito à mão (ex.: usuários ativos, que nunca vem da API). */
export interface NumeroFixo {
  valor: string;
  rotulo: string;
}

/**
 * Número vivo: `chave` liga ao `NumerosDoPortfolio` do db e `valor` é o número do build; o texto sai de `numeroCurto`,
 * o mesmo que o navegador usa ao atualizar, então build e vivo não divergem.
 */
export interface NumeroVivo {
  valor: number;
  rotulo: string;
  chave: 'lancamentosEconomia' | 'itensColecionados' | 'comandos' | 'grupos' | 'sugestoes';
}

/**
 * Número que sai dos dias do gráfico de contribuições, na mesma lista e janela das colunas: o build o conta na cópia
 * do JSON e o navegador o atualiza quando os dados vivos chegam. `diasDoGrafico` marca o item; não há `valor`.
 */
export interface NumeroDoGrafico {
  diasDoGrafico: true;
  rotulo: string;
}

export type Numero = NumeroFixo | NumeroVivo | NumeroDoGrafico;

/**
 * Rótulos da linha do tempo; os itens e as datas vivem em `src/dados/linha-do-tempo.ts`. `titulo` nomeia a lista
 * para leitor de tela; `ate` liga início e fim no período lido ("julho de 2021 até hoje").
 */
export interface TextosDaLinhaDoTempo {
  titulo: string;
  faixas: Record<Faixa, string>;
  atual: string;
  hoje: string;
  ate: string;
}

/**
 * `src` é o caminho público de um WebP já recortado (`/fotos/<id>.webp`, `/fotos/<id>-2.webp`); `largura` e `altura`
 * são as dimensões reais do arquivo, que fixam a caixa do diálogo (zero CLS). Foto de ficha com carrossel é 4:5.
 * `alt` descreve só o que a foto mostra.
 */
export interface FotoDaFicha {
  src: string;
  largura: number;
  altura: number;
  alt: string;
}

/**
 * `fotos` tem ao menos uma; a primeira é a capa (miniatura da lista) e, com mais de uma, o diálogo vira carrossel.
 * `revisadaPeloDono` só vira `true` na revisão do dono.
 */
export interface Ficha {
  nome: string;
  papel: string;
  frase: string;
  fotos: readonly FotoDaFicha[];
  revisadaPeloDono: boolean;
}

/**
 * Textos do carrossel da ficha. `contador` usa `{atual}` e `{total}`; `irPara` e `quantidade` usam `{n}`.
 * `rotulo` e `foto` alimentam `aria-roledescription` do trilho e de cada slide.
 */
export interface TextosDoCarrossel {
  rotulo: string;
  foto: string;
  anterior: string;
  proxima: string;
  irPara: string;
  contador: string;
  quantidade: string;
}

/** Cartão de projeto pessoal: `href` é o repositório público no GitHub e `pilha` tem 2 ou 3 rótulos. */
export interface OutroProjeto {
  nome: string;
  linha: string;
  pilha: readonly string[];
  href: string;
}

/**
 * Todo o texto da home e da página 404 num idioma. `pt.ts` e `en.ts` exportam `conteudo: Conteudo`.
 * `meta.idioma` é o nome do idioma escrito nele mesmo; rotula o link de troca na página do outro idioma.
 */
export interface Conteudo {
  meta: { titulo: string; descricao: string; idioma: string; previaAlt: Record<'home' | CasoId, string>; pular: string };
  abertura: {
    nome: string;
    cargo: string;
    local: string;
    resumo: string;
    provas: readonly [Prova, Prova, Prova];
    curriculo: string;
    curriculoCurto: string;
    contato: string;
  };
  capitulos: Record<CapituloId, Capitulo>;
  /** Chamado das páginas de caso para a home: `topo` é o link do cabeçalho; `fimTexto` e `fimBotao` fecham o caso; `outros` rotula a lista dos demais casos. */
  caso: { topo: string; fimTexto: string; fimBotao: string; outros: string };
  numeros: {
    bit: readonly Numero[];
    github: readonly Numero[];
    /**
     * Frase de leitor de tela do gráfico (fora da tela): `{n}` e `{data}` do recorde, `{ultimo}` a data do último dia,
     * `{dias}` os dias com contribuição. Preenchida pelos mesmos dados das colunas.
     */
    resumoDoGrafico: string;
  };
  outrosProjetos: {
    titulo: string;
    tituloDoCaso: string;
    itens: readonly OutroProjeto[];
  };
  trajetoria: {
    linhaDoTempo: TextosDaLinhaDoTempo;
    certificacoesRotulo: string;
    certificacoes: readonly string[];
  };
  sala: {
    fichas: Record<FichaId, Ficha>;
    abrir: string;
    fechar: string;
    carrossel: TextosDoCarrossel;
  };
  contato: {
    email: string;
    linkedin: string;
    github: string;
    curriculo: string;
    curriculoRotulo: string;
  };
  chat: { aviso: string; campo: string; enviar: string; enviando: string; indisponivel: string; limite: string; invalida: string };
  naoEncontrada: { titulo: string; texto: string; voltar: string };
  revisao: { dono: boolean };
}
