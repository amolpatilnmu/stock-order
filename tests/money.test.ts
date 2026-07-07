import { roundCurrency, roundTo } from '../src/utils/money';

describe('roundTo', () => {
  it('rounds to the requested decimal places (half-up)', () => {
    expect(roundTo(33.333333, 3)).toBe(33.333);
    expect(roundTo(33.335, 2)).toBe(33.34);
    expect(roundTo(1.005, 2)).toBe(1.01); // classic float edge case
    expect(roundTo(2.5, 0)).toBe(3);
  });

  it('handles zero decimal places', () => {
    expect(roundTo(100 / 3, 0)).toBe(33);
  });

  it('throws on negative decimal places', () => {
    expect(() => roundTo(1.23, -1)).toThrow();
  });

  it('throws on non-finite values', () => {
    expect(() => roundTo(Infinity, 2)).toThrow();
  });
});

describe('roundCurrency', () => {
  it('rounds to 2 decimal places', () => {
    expect(roundCurrency(59.999)).toBe(60);
    expect(roundCurrency(40.005)).toBe(40.01);
  });
});
