import {normalize, tokenize} from './normalize';

describe('normalize', () => {
  it('usuwa polskie diakrytyki, których nie rozkłada NFD', () => {
    expect(normalize('Żółć')).toBe('zolc');
    expect(normalize('łąka')).toBe('laka');
    expect(normalize('ŚĆIĄGA')).toBe('sciaga');
  });

  it('normalizuje nazwy produktów z etykiet', () => {
    expect(normalize('Śmietana 18%')).toBe('smietana 18');
    expect(normalize('Mąka pszenna typ 500')).toBe('maka pszenna typ 500');
    expect(normalize('Jogurt naturalny (bez cukru)')).toBe(
      'jogurt naturalny bez cukru',
    );
  });

  it('rozkłada diakrytyki innych alfabetów', () => {
    expect(normalize('Crème fraîche')).toBe('creme fraiche');
  });

  it('skleja wielokrotne odstępy i przycina brzegi', () => {
    expect(normalize('  mleko   3,2%  ')).toBe('mleko 3 2');
  });

  it('zwraca pusty tekst dla samych znaków interpunkcyjnych', () => {
    expect(normalize('--- ??? ---')).toBe('');
  });
});

describe('tokenize', () => {
  it('dzieli na słowa', () => {
    expect(tokenize('Mąka pszenna typ 500')).toEqual([
      'maka',
      'pszenna',
      'typ',
      '500',
    ]);
  });

  it('zwraca pustą listę dla pustego tekstu', () => {
    expect(tokenize('   ')).toEqual([]);
  });
});
