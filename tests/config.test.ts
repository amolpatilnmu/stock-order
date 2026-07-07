import { loadConfig } from '../src/config';

describe('loadConfig', () => {
  it('applies defaults when env vars are absent', () => {
    const cfg = loadConfig({});
    expect(cfg.port).toBe(3000);
    expect(cfg.defaultStockPrice).toBe(100);
    expect(cfg.shareDecimalPlaces).toBe(3);
    expect(cfg.marketTimezone).toBe('America/New_York');
    expect(cfg.marketOpen).toBe('09:30');
    expect(cfg.marketClose).toBe('16:00');
  });

  it('reads overrides from the environment', () => {
    const cfg = loadConfig({
      PORT: '8080',
      DEFAULT_STOCK_PRICE: '250.5',
      SHARE_DECIMAL_PLACES: '7',
      MARKET_TIMEZONE: 'Europe/London',
      MARKET_OPEN: '08:00',
      MARKET_CLOSE: '16:30',
    });
    expect(cfg.port).toBe(8080);
    expect(cfg.defaultStockPrice).toBe(250.5);
    expect(cfg.shareDecimalPlaces).toBe(7);
    expect(cfg.marketTimezone).toBe('Europe/London');
  });

  it('throws on invalid numeric env vars', () => {
    expect(() => loadConfig({ SHARE_DECIMAL_PLACES: 'abc' })).toThrow();
    expect(() => loadConfig({ DEFAULT_STOCK_PRICE: 'xyz' })).toThrow();
  });

  it('rejects out-of-range decimal places', () => {
    expect(() => loadConfig({ SHARE_DECIMAL_PLACES: '20' })).toThrow();
  });

  it('rejects a non-positive default price', () => {
    expect(() => loadConfig({ DEFAULT_STOCK_PRICE: '0' })).toThrow();
  });
});
