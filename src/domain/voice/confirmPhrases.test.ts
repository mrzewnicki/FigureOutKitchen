import {
  isCancelPhrase,
  isConfirmPhrase,
  normalizeTranscript,
} from './confirmPhrases';

describe('normalizeTranscript', () => {
  it('trimuje, obniża wielkość liter i usuwa końcową interpunkcję', () => {
    expect(normalizeTranscript('  Tak.  ')).toBe('tak');
    expect(normalizeTranscript('POTWIERDZAM!')).toBe('potwierdzam');
    expect(normalizeTranscript('tak…')).toBe('tak');
    expect(normalizeTranscript('nie,')).toBe('nie');
  });
});

describe('isConfirmPhrase', () => {
  it('rozpoznaje dokładne frazy', () => {
    expect(isConfirmPhrase('tak')).toBe(true);
    expect(isConfirmPhrase('potwierdzam')).toBe(true);
    expect(isConfirmPhrase('Tak')).toBe(true);
  });

  it('rozpoznaje warianty z interpunkcją i prostym prefiksem', () => {
    expect(isConfirmPhrase('tak,')).toBe(true);
    expect(isConfirmPhrase('tak.')).toBe(true);
    expect(isConfirmPhrase('tak!')).toBe(true);
    expect(isConfirmPhrase('tak, proszę')).toBe(true);
    expect(isConfirmPhrase('potwierdzam.')).toBe(true);
  });

  it('odrzuca inne wypowiedzi', () => {
    expect(isConfirmPhrase('')).toBe(false);
    expect(isConfirmPhrase('nie')).toBe(false);
    expect(isConfirmPhrase('dodaj mleko')).toBe(false);
    expect(isConfirmPhrase('taki sobie')).toBe(false);
  });
});

describe('isCancelPhrase', () => {
  it('rozpoznaje dokładne frazy i warianty', () => {
    expect(isCancelPhrase('nie')).toBe(true);
    expect(isCancelPhrase('anuluj')).toBe(true);
    expect(isCancelPhrase('nie,')).toBe(true);
    expect(isCancelPhrase('anuluj.')).toBe(true);
    expect(isCancelPhrase('nie dziękuję')).toBe(true);
  });

  it('odrzuca potwierdzenia i inne wypowiedzi', () => {
    expect(isCancelPhrase('tak')).toBe(false);
    expect(isCancelPhrase('potwierdzam')).toBe(false);
    expect(isCancelPhrase('dodaj mleko')).toBe(false);
    expect(isCancelPhrase('niedobrze')).toBe(false);
  });
});
