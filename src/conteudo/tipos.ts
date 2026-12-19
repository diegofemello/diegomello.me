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

export type Numero = NumeroFixo | NumeroVivo;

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
  chat: { aviso: string; campo: string; enviar: string; enviando: string; indisponivel: string; limite: string; invalida: string };
  naoEncontrada: { titulo: string; texto: string; voltar: string };
  revisao: { dono: boolean };
}
