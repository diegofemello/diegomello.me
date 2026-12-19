import { BASE_API, type IdiomaDaApi, type TurnoDoHistorico } from './api';
import { perguntar } from './perguntas';

function elemento<T extends Element>(raiz: ParentNode, seletor: string, tipo: new () => T): T | null {
  const achado = raiz.querySelector(seletor);
  return achado instanceof tipo ? achado : null;
}

/**
 * Liga o chat "pergunte sobre mim". Carregado sob demanda por `vivos.ts`, só com `CHAT_LIGADO` e a API de pé. O
 * histórico fica só em memória (nada em localStorage, cookie ou log) e se perde ao recarregar a página.
 */
export function iniciarChat(raiz: ParentNode, idioma: IdiomaDaApi): void {
  const form = elemento(raiz, '[data-chat]', HTMLFormElement);
  const campo = elemento(raiz, '#chat-pergunta', HTMLInputElement);
  const conversa = elemento(raiz, '[data-chat-conversa]', HTMLElement);
  const aviso = elemento(raiz, '[data-chat-aviso]', HTMLElement);
  const indisponivel = elemento(raiz, '[data-chat-indisponivel]', HTMLElement);
  const botao = form ? elemento(form, 'button[type="submit"]', HTMLButtonElement) : null;
  if (!form || !campo || !conversa || !aviso || !indisponivel || !botao) return;
  const textos = {
    limite: form.dataset.limite ?? '',
    invalida: form.dataset.invalida ?? '',
    enviar: form.dataset.enviar ?? botao.textContent ?? '',
    enviando: form.dataset.enviando ?? '',
  };

  const historico: TurnoDoHistorico[] = [];
  let enviando = false;

  const acrescentar = (papel: TurnoDoHistorico['papel'], texto: string): void => {
    const linha = document.createElement('p');
    linha.dataset.papel = papel;
    linha.textContent = texto;
    conversa.append(linha);
  };

  const trocarPeloEmail = (): void => {
    form.hidden = true;
    indisponivel.hidden = false;
    indisponivel.focus();
  };

  const esperar = (): void => {
    enviando = true;
    botao.disabled = true;
    botao.textContent = textos.enviando;
    form.setAttribute('aria-busy', 'true');
  };

  const liberar = (): void => {
    enviando = false;
    botao.disabled = false;
    botao.textContent = textos.enviar;
    form.removeAttribute('aria-busy');
  };

  form.hidden = false;
  form.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const pergunta = campo.value.trim();
    if (enviando || pergunta.length === 0) return;
    esperar();
    aviso.hidden = true;
    acrescentar('visitante', pergunta);
    campo.value = '';
    void perguntar(BASE_API, { pergunta, idioma, historico }).then((resultado) => {
      liberar();
      if (resultado.tipo === 'resposta') {
        historico.push({ papel: 'visitante', texto: pergunta }, { papel: 'site', texto: resultado.texto });
        acrescentar('site', resultado.texto);
        campo.focus();
        return;
      }
      if (resultado.tipo === 'limite' || resultado.tipo === 'invalida') {
        aviso.textContent = resultado.tipo === 'limite' ? textos.limite : textos.invalida;
        aviso.hidden = false;
        campo.value = pergunta;
        campo.focus();
        return;
      }
      trocarPeloEmail();
    });
  });
}
