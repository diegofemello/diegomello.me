import { BASE_API, type IdiomaDaApi, type TurnoDoHistorico } from './api';
import { perguntar } from './perguntas';

/**
 * Quadros de animação entre acrescentar a resposta e rolar a página: o 1º vê o ResizeObserver de `paradas-dom.ts`
 * agendar o refazer, o 2º roda o refazer (que tira `data-paradas`), o 3º religa `data-paradas` e o 4º rola.
 */
const QUADROS_ATE_AS_PARADAS = 4;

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

  const acrescentar = (papel: TurnoDoHistorico['papel'], texto: string): HTMLParagraphElement => {
    const linha = document.createElement('p');
    linha.dataset.papel = papel;
    linha.textContent = texto;
    conversa.append(linha);
    return linha;
  };

  /**
   * Depois da resposta: o início dela vai ao topo da caixa da conversa (rolagem interna, sem mexer na página) e, se o
   * fim do formulário ficou abaixo da janela, a página rola até o fim, onde o chat fecha a página e o encaixe aceita
   * parar. A rolagem da página espera `paradas-dom.ts` refazer as paradas com o novo tamanho (o ResizeObserver agenda
   * o refazer para o quadro seguinte, e o refazer religa `data-paradas` no outro): rolar antes faria o encaixe devolver
   * a página. Com o teclado aberto (`html[data-digitando]`), a página não vai ao fim: o navegador só traz o campo para a
   * área visível, se a resposta o empurrou para baixo do teclado.
   */
  const mostrarResposta = (linha: HTMLElement): void => {
    conversa.scrollTop += linha.getBoundingClientRect().top - conversa.getBoundingClientRect().top;
    let quadros = 0;
    const passo = (): void => {
      quadros += 1;
      if (quadros < QUADROS_ATE_AS_PARADAS) {
        requestAnimationFrame(passo);
        return;
      }
      if (document.documentElement.hasAttribute('data-digitando')) {
        campo.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (form.getBoundingClientRect().bottom > window.innerHeight) {
        window.scrollTo({ top: document.documentElement.scrollHeight - window.innerHeight });
      }
    };
    requestAnimationFrame(passo);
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
        mostrarResposta(acrescentar('site', resultado.texto));
        campo.focus({ preventScroll: true });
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
