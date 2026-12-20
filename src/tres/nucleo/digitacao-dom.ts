import { abreTeclado, decidirDigitacao, DIGITACAO_PARADA, ESPERA_DA_SAIDA_MS, type EstadoDaDigitacao, type EventoDaDigitacao } from './digitacao';

/**
 * Evento da janela quando o modo digitação desliga, com as alturas já soltas e `data-digitando` ainda ligado (o encaixe
 * segue desligado): quem pulou o `resize` mede a página uma vez ali, sem o guarda de `digitando()`.
 */
export const FIM_DA_DIGITACAO = 'fimdadigitacao';

const CONFERENCIA_DA_SAIDA_MS = 100;

/** `html[data-digitando]`: um campo de texto está em foco (ou acabou de sair dele e o teclado ainda fecha). */
export const digitando = (): boolean => document.documentElement.hasAttribute('data-digitando');

/** O alvo de um foco abre teclado de texto (`abreTeclado`). */
export function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false;
  const somenteLeitura = (alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement) && (alvo.readOnly || alvo.disabled);
  return abreTeclado(alvo.tagName.toLowerCase(), alvo.getAttribute('type'), alvo.isContentEditable, somenteLeitura);
}

/**
 * Modo digitação (`decidirDigitacao`), só com o ponteiro principal de toque (`(pointer: coarse)`): no desktop o foco
 * fica no campo e a janela redimensionada precisa remedir a página. Ao ligar, as seções da página que não têm o campo ficam com a altura atual em
 * px (a janela que o teclado encolhe não encolhe as alturas em `vh`, e a página não salta) e `html[data-digitando]`
 * desliga o encaixe (CSS da home). Ao desligar, solta as alturas, avisa `FIM_DA_DIGITACAO` e então tira o atributo.
 */
function iniciarDigitacao(): void {
  const raiz = document.documentElement;
  let estado: EstadoDaDigitacao = DIGITACAO_PARADA;
  let alturaCheia = 0;
  let relogio: number | null = null;
  const congeladas: { secao: HTMLElement; altura: string }[] = [];
  const alturaVisual = () => window.visualViewport?.height ?? window.innerHeight;

  const parar = () => {
    if (relogio === null) return;
    window.clearTimeout(relogio);
    relogio = null;
  };

  const ligar = (campo: EventTarget | null) => {
    alturaCheia = alturaVisual();
    const secoes = Array.from(document.querySelectorAll<HTMLElement>('main > section'));
    const alturas = secoes.map((secao) => secao.getBoundingClientRect().height);
    secoes.forEach((secao, k) => {
      if (campo instanceof Node && secao.contains(campo)) return;
      congeladas.push({ secao, altura: secao.style.height });
      secao.style.height = `${alturas[k] ?? 0}px`;
    });
    raiz.dataset.digitando = '';
  };

  const desligar = () => {
    parar();
    for (const { secao, altura } of congeladas) secao.style.height = altura;
    congeladas.length = 0;
    window.dispatchEvent(new Event(FIM_DA_DIGITACAO));
    delete raiz.dataset.digitando;
  };

  const aplicar = (evento: EventoDaDigitacao, campo: EventTarget | null = null) => {
    const decisao = decidirDigitacao(estado, evento);
    estado = decisao.estado;
    if (decisao.mudanca === 'ligou') ligar(campo);
    else if (decisao.mudanca === 'desligou') desligar();
    if (estado.saidaEm === null) parar();
  };

  const conferir = () => {
    relogio = null;
    aplicar({ tipo: 'relogio', agora: performance.now(), alturaVisual: alturaVisual(), alturaCheia });
    if (estado.ligado && estado.saidaEm !== null) relogio = window.setTimeout(conferir, CONFERENCIA_DA_SAIDA_MS);
  };

  const toque = window.matchMedia('(pointer: coarse)');

  document.addEventListener('focusin', (evento) => {
    aplicar({ tipo: 'foco', campo: toque.matches && ehCampoDeTexto(evento.target), agora: performance.now() }, evento.target);
  });
  document.addEventListener('focusout', () => {
    const antes = estado.saidaEm;
    aplicar({ tipo: 'desfoco', agora: performance.now() });
    if (antes === null && estado.saidaEm !== null) {
      parar();
      relogio = window.setTimeout(conferir, ESPERA_DA_SAIDA_MS);
    }
  });
}

if (typeof document !== 'undefined') iniciarDigitacao();
