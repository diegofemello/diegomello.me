import type { CapituloId, FichaId } from './ids';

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
}

/**
 * Número exibido. `chave` liga o valor do build ao vivo (`NumerosDoPortfolio` do db);
 * sem `chave`, o valor é fixo (ex.: usuários ativos, que nunca vem da API).
 */
export interface Numero {
  valor: string;
  rotulo: string;
  chave?: 'lancamentosEconomia' | 'itensColecionados' | 'comandos' | 'grupos' | 'sugestoes';
}

export interface Marco {
  ano: string;
  texto: string;
}

/** `foto` é o caminho público (`/fotos/<id>.webp`); `revisadaPeloDono` só vira `true` na revisão do dono. */
export interface Ficha {
  nome: string;
  papel: string;
  frase: string;
  foto: string;
  alt: string;
  revisadaPeloDono: boolean;
}

/**
 * Todo o texto da home e da página 404 num idioma. `pt.ts` e `en.ts` exportam `conteudo: Conteudo`.
 * `meta.idioma` é o nome do idioma escrito nele mesmo; rotula o link de troca na página do outro idioma.
 */
export interface Conteudo {
  meta: { titulo: string; descricao: string; idioma: string };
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
  numeros: {
    bit: readonly Numero[];
    github: readonly Numero[];
  };
  trajetoria: {
    marcos: readonly Marco[];
    certificacoesRotulo: string;
    certificacoes: readonly string[];
  };
  sala: {
    fichas: Record<FichaId, Ficha>;
    abrir: string;
    fechar: string;
  };
  contato: {
    email: string;
    linkedin: string;
    github: string;
    curriculo: string;
    curriculoRotulo: string;
  };
  chat: { aviso: string; campo: string; enviar: string; indisponivel: string; limite: string; invalida: string };
  naoEncontrada: { titulo: string; texto: string; voltar: string };
  revisao: { dono: boolean };
}
