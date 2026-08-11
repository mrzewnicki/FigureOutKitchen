import {extractValidBarcodes} from './extractValidBarcodes';

describe('extractValidBarcodes', () => {
  it('returns empty for missing or invalid codes', () => {
    expect(extractValidBarcodes(undefined)).toEqual([]);
    expect(extractValidBarcodes([])).toEqual([]);
    expect(extractValidBarcodes(['123', 'abc'])).toEqual([]);
  });

  it('keeps valid EAN-13 and drops checksum failures', () => {
    // 5901234123457 — popularny przykład z poprawną sumą (OFF tests)
    expect(extractValidBarcodes(['5901234123457', '5901234123450'])).toEqual([
      '5901234123457',
    ]);
  });

  it('deduplicates and strips non-digits', () => {
    expect(
      extractValidBarcodes(['590 1234 123457', '5901234123457']),
    ).toEqual(['5901234123457']);
  });
});
