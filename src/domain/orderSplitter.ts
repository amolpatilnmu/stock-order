import { AppConfig } from '../config';
import { ValidationError } from '../utils/errors';
import { roundCurrency, roundTo } from '../utils/money';
import { OrderLeg, SplitOrderRequest } from './types';

/** Weights must sum to 100% within this tolerance to allow for rounding. */
const WEIGHT_SUM_TOLERANCE = 0.01;
const EXPECTED_WEIGHT_TOTAL = 100;

export interface SplitResult {
  legs: OrderLeg[];
  allocatedAmount: number;
  decimalPlaces: number;
}

/**
 * Splits a total investment amount across a model portfolio.
 *
 * For each holding:
 *   targetAmount = amount * (weight / 100)
 *   price        = holding.price ?? config.defaultStockPrice
 *   quantity     = round(targetAmount / price, decimalPlaces)
 *   filledAmount = quantity * price
 *
 * The same maths applies to BUY and SELL — the difference is purely semantic
 * (direction of the trade), so the caller records `orderType` separately.
 */
export function splitOrder(request: SplitOrderRequest, config: AppConfig): SplitResult {
  const { amount, portfolio } = request;
  const holdings = portfolio.holdings;

  const decimalPlaces = request.decimalPlaces ?? config.shareDecimalPlaces;

  const weightTotal = holdings.reduce((sum, h) => sum + h.weight, 0);
  if (Math.abs(weightTotal - EXPECTED_WEIGHT_TOTAL) > WEIGHT_SUM_TOLERANCE) {
    throw new ValidationError(
      `Portfolio weights must sum to ${EXPECTED_WEIGHT_TOTAL}%, received ${weightTotal}%`,
      { weightTotal },
    );
  }

  const symbols = new Set<string>();
  for (const h of holdings) {
    const symbol = h.symbol.toUpperCase();
    if (symbols.has(symbol)) {
      throw new ValidationError(`Duplicate symbol in portfolio: ${symbol}`, { symbol });
    }
    symbols.add(symbol);
  }

  const legs: OrderLeg[] = holdings.map((holding) => {
    const price = holding.price ?? config.defaultStockPrice;
    const priceSource = holding.price !== undefined ? 'PARTNER' : 'DEFAULT';
    const targetAmount = roundCurrency(amount * (holding.weight / 100));
    const quantity = roundTo(targetAmount / price, decimalPlaces);
    const filledAmount = roundCurrency(quantity * price);

    return {
      symbol: holding.symbol.toUpperCase(),
      weight: holding.weight,
      price,
      priceSource,
      targetAmount,
      quantity,
      filledAmount,
    };
  });

  const allocatedAmount = roundCurrency(
    legs.reduce((sum, leg) => sum + leg.filledAmount, 0),
  );

  return { legs, allocatedAmount, decimalPlaces };
}
