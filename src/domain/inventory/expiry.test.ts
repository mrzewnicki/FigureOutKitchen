import {expiryInfo, mostUrgentStatus} from './expiry';

const today = '2026-03-10';

describe('expiryInfo', () => {
  it('nie ocenia produktu bez terminu', () => {
    expect(expiryInfo(undefined, today)).toEqual({status: 'none'});
  });

  it('traktuje dzień terminu jako jeszcze dobry', () => {
    expect(expiryInfo(today, today)).toEqual({status: 'warning', daysLeft: 0});
  });

  it('ostrzega na trzy dni przed terminem', () => {
    expect(expiryInfo('2026-03-13', today)).toEqual({
      status: 'warning',
      daysLeft: 3,
    });
  });

  it('nie ostrzega przy czterech dniach', () => {
    expect(expiryInfo('2026-03-14', today)).toEqual({
      status: 'ok',
      daysLeft: 4,
    });
  });

  it('oznacza przeterminowanie od dnia po terminie', () => {
    expect(expiryInfo('2026-03-09', today)).toEqual({
      status: 'expired',
      daysLeft: -1,
    });
  });

  it('ignoruje niepoprawną datę zamiast zgadywać', () => {
    expect(expiryInfo('2026-02-31', today)).toEqual({status: 'none'});
  });
});

describe('mostUrgentStatus', () => {
  it('przeterminowane wygrywa nad ostrzeżeniem', () => {
    expect(mostUrgentStatus(['ok', 'warning', 'expired'])).toBe('expired');
  });

  it('ostrzeżenie wygrywa nad stanem dobrym', () => {
    expect(mostUrgentStatus(['ok', 'warning'])).toBe('warning');
  });

  it('brak terminów daje brak oceny', () => {
    expect(mostUrgentStatus(['none', 'none'])).toBe('none');
  });

  it('pusta lista daje brak oceny', () => {
    expect(mostUrgentStatus([])).toBe('none');
  });
});
