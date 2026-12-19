import { describe, expect, it } from 'vitest';
import { rolagemAposRecolher } from './recolher';

describe('rolagemAposRecolher: o leitor segue no mesmo trecho quando a seção alta encolhe', () => {
  it('seção que não encolheu: acompanha o deslocamento do topo', () => {
    expect(rolagemAposRecolher({ rolagem: 5200, topoAntes: 5000, topoDepois: 4000, alturaDepois: 1500, janela: 900 })).toBe(4200);
  });

  it('seção que encolheu: a distância percorrida cabe no que sobrou', () => {
    expect(rolagemAposRecolher({ rolagem: 5900, topoAntes: 5000, topoDepois: 5000, alturaDepois: 1500, janela: 900 })).toBe(5600);
  });

  it('seção que ficou menor que a janela: volta ao topo dela', () => {
    expect(rolagemAposRecolher({ rolagem: 7000, topoAntes: 5000, topoDepois: 4800, alturaDepois: 700, janela: 900 })).toBe(4800);
  });

  it('rolagem antes do topo da seção (distância negativa): preserva a posição relativa', () => {
    expect(rolagemAposRecolher({ rolagem: 4900, topoAntes: 5000, topoDepois: 4600, alturaDepois: 700, janela: 900 })).toBe(4500);
  });

  it('nunca devolve rolagem negativa', () => {
    expect(rolagemAposRecolher({ rolagem: 50, topoAntes: 100, topoDepois: 0, alturaDepois: 700, janela: 900 })).toBe(0);
  });
});
