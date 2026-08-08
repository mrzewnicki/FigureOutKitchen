import {matchByName} from './matchName';

interface Entry {
  name: string;
  aliases?: string[];
}

const entries: Entry[] = [
  {name: 'Mleko 3,2%'},
  {name: 'Mleko kokosowe'},
  {name: 'Mąka pszenna'},
  {name: 'Śmietana 18%', aliases: ['Kwaśna śmietana']},
  {name: 'Masło extra'},
  {name: 'Ser żółty', aliases: ['Gouda']},
];

function search(query: string) {
  return matchByName(query, entries, entry => [
    entry.name,
    ...(entry.aliases ?? []),
  ]);
}

describe('matchByName', () => {
  it('zwraca pustą listę dla pustego zapytania', () => {
    expect(search('   ')).toEqual([]);
  });

  it('stawia dopasowanie dokładne przed prefiksem', () => {
    const results = search('mleko kokosowe');
    expect(results[0]?.item.name).toBe('Mleko kokosowe');
    expect(results[0]?.kind).toBe('exact');
  });

  it('znajduje po prefiksie i porządkuje od najkrótszej nazwy', () => {
    const results = search('mleko');
    expect(results.map(result => result.item.name)).toEqual([
      'Mleko 3,2%',
      'Mleko kokosowe',
    ]);
    expect(results.every(result => result.kind === 'prefix')).toBe(true);
  });

  it('ignoruje diakrytyki w zapytaniu i w danych', () => {
    const results = search('maka');
    expect(results[0]?.item.name).toBe('Mąka pszenna');
  });

  it('znajduje po aliasie', () => {
    const results = search('gouda');
    expect(results[0]?.item.name).toBe('Ser żółty');
    expect(results[0]?.kind).toBe('exact');
  });

  it('znajduje po fragmencie w środku nazwy', () => {
    const results = search('extra');
    expect(results[0]?.item.name).toBe('Masło extra');
    expect(results[0]?.kind).toBe('contains');
  });

  it('wybacza literówkę w dłuższym słowie', () => {
    const results = search('smietena');
    expect(results[0]?.item.name).toBe('Śmietana 18%');
    expect(results[0]?.kind).toBe('fuzzy');
  });

  it('nie wybacza literówki w krótkim słowie', () => {
    expect(matchByName('sok', [{name: 'sos'}], entry => [entry.name])).toEqual(
      [],
    );
  });

  it('dopasowuje zapytanie wielowyrazowe w dowolnej kolejności', () => {
    const results = matchByName(
      'pszenna maka',
      entries,
      entry => [entry.name, ...(entry.aliases ?? [])],
    );
    expect(results[0]?.item.name).toBe('Mąka pszenna');
    expect(results[0]?.kind).toBe('contains');
  });

  it('nie zwraca niczego, gdy nic nie pasuje', () => {
    expect(search('czekolada')).toEqual([]);
  });
});
