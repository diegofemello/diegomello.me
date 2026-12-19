import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  cenaQueEmpresta,
  ENQUADRAMENTO_CELULAR,
  ENQUADRAMENTO_DESKTOP,
  mediaDasVisoes,
  type ParcelaDaVisao,
  type VisaoMedia,
  visaoEmprestada,
} from './enquadramento';

const visao = (x: number, zoom?: number, deslocamento?: readonly [number, number]) => ({
  posicao: new THREE.Vector3(x, 0, 10),
  alvo: new THREE.Vector3(x, 0, 0),
  ...(zoom === undefined ? {} : { zoom }),
  ...(deslocamento === undefined ? {} : { deslocamento }),
});
const anterior = (): VisaoMedia => ({
  posicao: new THREE.Vector3(0, 0, 10),
  alvo: new THREE.Vector3(0, 0, 0),
  zoom: 1,
  deslocamento: [0, 0],
});
const PADRAO = { deslocamento: [0.2, -0.1] as const, zoom: 0.8 };
const media = (parcelas: ParcelaDaVisao[], antes = anterior()) => {
  const saida = anterior();
  mediaDasVisoes(parcelas, antes, saida);
  return saida;
};

describe('média das visões com seção sem cena', () => {
  it('a seção sem cena entra com a câmera e o zoom do quadro anterior, pelo peso dela', () => {
    const saida = media([
      { peso: 0.5, visao: visao(10, 2), padrao: ENQUADRAMENTO_CELULAR },
      { peso: 0.5, visao: null, padrao: ENQUADRAMENTO_CELULAR },
    ]);
    expect(saida.posicao.x).toBeCloseTo(5);
    expect(saida.alvo.x).toBeCloseTo(5);
    expect(saida.zoom).toBeCloseTo(1.5);
  });

  it('cruzando a seção sem cena, a câmera anda aos poucos em vez de saltar para a cena seguinte', () => {
    const saida = media([
      { peso: 0.9, visao: null, padrao: ENQUADRAMENTO_CELULAR },
      { peso: 0.1, visao: visao(10), padrao: ENQUADRAMENTO_CELULAR },
    ]);
    expect(saida.posicao.x).toBeCloseTo(1);
  });

  it('só seção sem cena: fica a visão anterior, com o deslocamento padrão da seção', () => {
    const antes = anterior();
    antes.posicao.set(3, 4, 5);
    antes.zoom = 0.7;
    const saida = media([{ peso: 1, visao: null, padrao: PADRAO }], antes);
    expect(saida.posicao.toArray()).toEqual([3, 4, 5]);
    expect(saida.zoom).toBeCloseTo(0.7);
    expect(saida.deslocamento[0]).toBeCloseTo(0.2);
    expect(saida.deslocamento[1]).toBeCloseTo(-0.1);
  });

  it('a visão sem deslocamento nem zoom usa o padrão da seção', () => {
    const saida = media([{ peso: 1, visao: visao(0), padrao: PADRAO }]);
    expect(saida.zoom).toBeCloseTo(0.8);
    expect(saida.deslocamento[0]).toBeCloseTo(0.2);
  });

  it('a saída pode ser o próprio anterior', () => {
    const antes = anterior();
    mediaDasVisoes(
      [
        { peso: 0.5, visao: null, padrao: ENQUADRAMENTO_CELULAR },
        { peso: 0.5, visao: visao(8, 1, [0.4, 0]), padrao: ENQUADRAMENTO_CELULAR },
      ],
      antes,
      antes,
    );
    expect(antes.posicao.x).toBeCloseTo(4);
    expect(antes.deslocamento[0]).toBeCloseTo(0.2);
  });
});

describe('câmera emprestada à seção sem cena', () => {
  const montadas = (...indices: number[]) => (j: number) => indices.includes(j);

  it('empresta da cena montada mais próxima antes dela', () => {
    const montada = montadas(0, 2, 3, 5);
    expect(cenaQueEmpresta(1, 9, montada)).toBe(0);
    expect(cenaQueEmpresta(4, 9, montada)).toBe(3);
    expect(cenaQueEmpresta(8, 9, montada)).toBe(5);
  });

  it('sem cena montada antes, empresta da mais próxima depois; sem nenhuma, -1', () => {
    expect(cenaQueEmpresta(1, 9, montadas(5, 7))).toBe(5);
    expect(cenaQueEmpresta(1, 9, montadas())).toBe(-1);
  });

  it('a seção sem cena que pega emprestado do bit recebe o zoom e o deslocamento do bit, não os dela', () => {
    const bit = ENQUADRAMENTO_DESKTOP.bit;
    const contato = ENQUADRAMENTO_DESKTOP.contato;
    expect(bit.zoom).not.toBeCloseTo(contato.zoom);
    const emprestada = visaoEmprestada(visao(7), bit, anterior());
    const saida = media([{ peso: 1, visao: emprestada, padrao: contato }]);
    expect(saida.posicao.x).toBeCloseTo(7);
    expect(saida.alvo.x).toBeCloseTo(7);
    expect(saida.zoom).toBeCloseTo(bit.zoom);
    expect(saida.deslocamento[0]).toBeCloseTo(bit.deslocamento[0]);
    expect(saida.deslocamento[1]).toBeCloseTo(bit.deslocamento[1]);
  });

  it('o zoom e o deslocamento da própria visão da doadora valem antes do padrão dela', () => {
    const emprestada = visaoEmprestada(visao(2, 2.5, [0.1, 0.3]), ENQUADRAMENTO_DESKTOP.bit, anterior());
    const saida = media([{ peso: 1, visao: emprestada, padrao: ENQUADRAMENTO_DESKTOP.sala }]);
    expect(saida.zoom).toBeCloseTo(2.5);
    expect(saida.deslocamento[0]).toBeCloseTo(0.1);
    expect(saida.deslocamento[1]).toBeCloseTo(0.3);
  });

  it('no celular, emprestada do bit, a seção leva o zoom da câmera dele e nenhum deslocamento', () => {
    const emprestada = visaoEmprestada(visao(3, 2.8), ENQUADRAMENTO_CELULAR, anterior());
    const saida = media([{ peso: 1, visao: emprestada, padrao: ENQUADRAMENTO_CELULAR }]);
    expect(saida.zoom).toBeCloseTo(2.8);
    expect(saida.deslocamento).toEqual([0, 0]);
  });

  it('com a câmera emprestada, cruzar a seção sem cena é ponderado e não depende do quadro anterior', () => {
    const antes = anterior();
    antes.posicao.set(100, 0, 10);
    const saida = media(
      [
        { peso: 0.86, visao: visao(0), padrao: ENQUADRAMENTO_CELULAR },
        { peso: 0.14, visao: visao(10), padrao: ENQUADRAMENTO_CELULAR },
      ],
      antes,
    );
    expect(saida.posicao.x).toBeCloseTo(1.4);
  });
});
