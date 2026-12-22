import { BASE_API, CHAT_LIGADO, type IdiomaDaApi, type NumerosDoPortfolio } from './api';
import { numeroCurto } from './formato';
import { buscarNumeros } from './numeros';

type ChaveNumero = Exclude<keyof NumerosDoPortfolio, 'atualizadoEm'>;

const CHAVES: readonly ChaveNumero[] = ['comandos', 'grupos', 'lancamentosEconomia', 'itensColecionados', 'sugestoes'];

function idiomaDaPagina(): IdiomaDaApi {
  return document.documentElement.lang.startsWith('en') ? 'en' : 'pt';
}

function aplicar(numeros: NumerosDoPortfolio): void {
  const idioma = idiomaDaPagina();
  for (const chave of CHAVES) {
    for (const elemento of document.querySelectorAll(`[data-numero="${chave}"]`)) {
      elemento.textContent = numeroCurto(numeros[chave], idioma);
    }
  }
}

async function iniciar(): Promise<void> {
  if (document.querySelector('[data-numero]') === null) return;
  const numeros = await buscarNumeros(BASE_API);
  if (numeros === null) return;
  aplicar(numeros);
  if (!CHAT_LIGADO || document.querySelector('[data-chat]') === null) return;
  const chat = await import('./chat');
  chat.iniciarChat(document, idiomaDaPagina());
}

void iniciar();
