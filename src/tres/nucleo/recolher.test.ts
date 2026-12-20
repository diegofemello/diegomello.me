import { describe, expect, it } from 'vitest';
import { rolagemAposAncorar, rolagemAposEncolher, rolagemAposRecolher } from './recolher';

describe('rolagemAposAncorar: o texto sob o centro da janela fica onde o leitor o via', () => {
  const base = { janela: 900, alturaDocumento: 12000 };

  it('texto que desceu no documento: a rolagem desce junto e o topo na janela não muda', () => {
    expect(rolagemAposAncorar({ ...base, rolagem: 5000, topoAntes: 300, topoDepois: 900 })).toBe(5600);
  });

  it('texto que subiu no documento: a rolagem sobe junto', () => {
    expect(rolagemAposAncorar({ ...base, rolagem: 5000, topoAntes: 300, topoDepois: -1700 })).toBe(3000);
  });

  it('texto que não se moveu: a rolagem não muda', () => {
    expect(rolagemAposAncorar({ ...base, rolagem: 5000, topoAntes: 300, topoDepois: 300 })).toBe(5000);
  });

  it('nunca passa do fim do documento nem fica negativa', () => {
    expect(rolagemAposAncorar({ ...base, rolagem: 11000, topoAntes: 300, topoDepois: 2300 })).toBe(11100);
    expect(rolagemAposAncorar({ ...base, rolagem: 500, topoAntes: 300, topoDepois: -900 })).toBe(0);
  });
});

describe('rolagemAposEncolher: uma seção encolhe e as outras ficam', () => {
  const base = { topoAntes: 3000, alturaAntes: 1440, janela: 900 };

  it('seção acima do centro da janela: a rolagem desce o que ela perdeu', () => {
    expect(rolagemAposEncolher({ ...base, rolagem: 5200, topoDepois: 3000, alturaDepois: 700 })).toBe(4460);
  });

  it('seção abaixo do centro da janela: a rolagem não muda', () => {
    expect(rolagemAposEncolher({ ...base, rolagem: 2000, topoDepois: 3000, alturaDepois: 700 })).toBe(2000);
  });

  it('centro da janela dentro da seção: segue a regra do recolhimento global', () => {
    expect(rolagemAposEncolher({ ...base, rolagem: 3100, topoDepois: 3000, alturaDepois: 1100 })).toBe(3100);
    expect(rolagemAposEncolher({ ...base, rolagem: 3400, topoDepois: 3000, alturaDepois: 1100 })).toBe(3200);
  });

  it('nunca devolve rolagem negativa', () => {
    expect(rolagemAposEncolher({ ...base, rolagem: 100, topoAntes: 0, topoDepois: 0, alturaAntes: 50, alturaDepois: 0 })).toBe(50);
    expect(rolagemAposEncolher({ ...base, rolagem: 100, topoAntes: 0, topoDepois: 0, alturaDepois: 0 })).toBe(0);
    expect(rolagemAposEncolher({ ...base, rolagem: 1600, topoAntes: 0, topoDepois: 0, alturaDepois: 0 })).toBe(160);
  });
});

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
