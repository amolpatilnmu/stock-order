import { AppConfig } from '../src/config';
import { splitOrder } from '../src/domain/orderSplitter';
import { SplitOrderRequest } from '../src/domain/types';
import { ValidationError } from '../src/utils/errors';

const config: AppConfig = {
  port: 3000,
  defaultStockPrice: 100,
  shareDecimalPlaces: 3,
  marketTimezone: 'America/New_York',
  marketOpen: '09:30',
  marketClose: '16:00',
};

function baseRequest(overrides: Partial<SplitOrderRequest> = {}): SplitOrderRequest {
  return {
    orderType: 'BUY',
    amount: 100,
    portfolio: {
      name: 'Test',
      holdings: [
        { symbol: 'AAPL', weight: 60 },
        { symbol: 'TSLA', weight: 40 },
      ],
    },
    ...overrides,
  };
}

describe('splitOrder', () => {
  it('splits the amount by weight using the default price', () => {
    const result = splitOrder(baseRequest(), config);

    expect(result.legs).toHaveLength(2);
    const [aapl, tsla] = result.legs;

    expect(aapl).toMatchObject({
      symbol: 'AAPL',
      weight: 60,
      price: 100,
      priceSource: 'DEFAULT',
      targetAmount: 60,
      quantity: 0.6,
      filledAmount: 60,
    });
    expect(tsla).toMatchObject({ symbol: 'TSLA', quantity: 0.4, filledAmount: 40 });
    expect(result.allocatedAmount).toBe(100);
    expect(result.decimalPlaces).toBe(3);
  });

  it('prioritises partner-supplied price over the default', () => {
    const result = splitOrder(
      baseRequest({
        amount: 1000,
        portfolio: {
          holdings: [
            { symbol: 'AAPL', weight: 50, price: 250 },
            { symbol: 'TSLA', weight: 50 },
          ],
        },
      }),
      config,
    );

    const [aapl, tsla] = result.legs;
    expect(aapl.price).toBe(250);
    expect(aapl.priceSource).toBe('PARTNER');
    expect(aapl.quantity).toBe(2); // 500 / 250
    expect(tsla.price).toBe(100);
    expect(tsla.priceSource).toBe('DEFAULT');
    expect(tsla.quantity).toBe(5); // 500 / 100
  });

  it('rounds share quantities to the configured decimal places', () => {
    const result = splitOrder(
      baseRequest({
        amount: 100,
        portfolio: { holdings: [{ symbol: 'AAPL', weight: 100, price: 3 }] },
      }),
      config,
    );
    // 100 / 3 = 33.3333... -> 33.333 at 3 dp
    expect(result.legs[0].quantity).toBe(33.333);
  });

  it('honours a per-request decimalPlaces override', () => {
    const result = splitOrder(
      baseRequest({
        amount: 100,
        decimalPlaces: 7,
        portfolio: { holdings: [{ symbol: 'AAPL', weight: 100, price: 3 }] },
      }),
      config,
    );
    expect(result.decimalPlaces).toBe(7);
    expect(result.legs[0].quantity).toBe(33.3333333);
  });

  it('supports whole-share (0 decimal) configuration', () => {
    const result = splitOrder(
      baseRequest({
        amount: 100,
        decimalPlaces: 0,
        portfolio: { holdings: [{ symbol: 'AAPL', weight: 100, price: 30 }] },
      }),
      config,
    );
    // 100 / 30 = 3.33 -> 3 shares -> 3 * 30 = 90 filled
    expect(result.legs[0].quantity).toBe(3);
    expect(result.legs[0].filledAmount).toBe(90);
  });

  it('works identically for SELL orders', () => {
    const buy = splitOrder(baseRequest({ orderType: 'BUY' }), config);
    const sell = splitOrder(baseRequest({ orderType: 'SELL' }), config);
    expect(sell.legs).toEqual(buy.legs);
  });

  it('normalises symbols to upper case', () => {
    const result = splitOrder(
      baseRequest({ portfolio: { holdings: [{ symbol: 'aapl', weight: 100 }] } }),
      config,
    );
    expect(result.legs[0].symbol).toBe('AAPL');
  });

  it('throws when weights do not sum to 100', () => {
    expect(() =>
      splitOrder(
        baseRequest({
          portfolio: {
            holdings: [
              { symbol: 'AAPL', weight: 60 },
              { symbol: 'TSLA', weight: 30 },
            ],
          },
        }),
        config,
      ),
    ).toThrow(ValidationError);
  });

  it('allows weights within the rounding tolerance', () => {
    const result = splitOrder(
      baseRequest({
        amount: 99,
        portfolio: {
          holdings: [
            { symbol: 'A', weight: 33.33 },
            { symbol: 'B', weight: 33.33 },
            { symbol: 'C', weight: 33.34 },
          ],
        },
      }),
      config,
    );
    expect(result.legs).toHaveLength(3);
  });

  it('throws on duplicate symbols', () => {
    expect(() =>
      splitOrder(
        baseRequest({
          portfolio: {
            holdings: [
              { symbol: 'AAPL', weight: 50 },
              { symbol: 'aapl', weight: 50 },
            ],
          },
        }),
        config,
      ),
    ).toThrow(/Duplicate symbol/);
  });
});
