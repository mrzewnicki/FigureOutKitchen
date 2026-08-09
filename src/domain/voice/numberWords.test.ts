import {parseNumberPhrase} from './numberWords';

describe('parseNumberPhrase', () => {
  it('parsuje cyfry', () => {
    expect(parseNumberPhrase(['2', 'litry'])).toEqual({
      value: 2,
      consumed: 1,
    });
    expect(parseNumberPhrase(['10'])).toEqual({value: 10, consumed: 1});
  });

  it('parsuje podstawowe liczebniki słowne', () => {
    expect(parseNumberPhrase(['jeden'])).toEqual({value: 1, consumed: 1});
    expect(parseNumberPhrase(['dwa', 'litry'])).toEqual({
      value: 2,
      consumed: 1,
    });
    expect(parseNumberPhrase(['trzy'])).toEqual({value: 3, consumed: 1});
    expect(parseNumberPhrase(['cztery'])).toEqual({value: 4, consumed: 1});
    expect(parseNumberPhrase(['piec'])).toEqual({value: 5, consumed: 1});
  });

  it('parsuje pół i półtora', () => {
    expect(parseNumberPhrase(['pol'])).toEqual({value: 0.5, consumed: 1});
    expect(parseNumberPhrase(['poltora', 'litra'])).toEqual({
      value: 1.5,
      consumed: 1,
    });
    expect(parseNumberPhrase(['poltorej'])).toEqual({
      value: 1.5,
      consumed: 1,
    });
  });

  it('obsługuje formy rodzaju żeńskiego', () => {
    expect(parseNumberPhrase(['jedna'])).toEqual({value: 1, consumed: 1});
    expect(parseNumberPhrase(['dwie'])).toEqual({value: 2, consumed: 1});
  });

  it('zwraca undefined dla nie-liczby', () => {
    expect(parseNumberPhrase([])).toBeUndefined();
    expect(parseNumberPhrase(['mleko'])).toBeUndefined();
    expect(parseNumberPhrase(['litry'])).toBeUndefined();
  });
});
