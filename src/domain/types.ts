export type OrderType = 'BUY' | 'SELL';

export type MarketStatus = 'OPEN' | 'CLOSED';

/** A single stock inside a model portfolio. */
export interface PortfolioHolding {
  symbol: string;
  /** Target weight of the holding, expressed as a percentage (0-100]. */
  weight: number;
  /** Optional market price supplied by the partner; overrides the default price. */
  price?: number;
}

export interface ModelPortfolio {
  name?: string;
  holdings: PortfolioHolding[];
}

/** Input to the order splitter. */
export interface SplitOrderRequest {
  orderType: OrderType;
  amount: number;
  portfolio: ModelPortfolio;
  /** Optional per-request override of the configured decimal places. */
  decimalPlaces?: number;
}

/** Per-stock breakdown produced by the order splitter. */
export interface OrderLeg {
  symbol: string;
  weight: number;
  /** Price used for the leg (partner-provided or configured default). */
  price: number;
  /** Whether the leg price came from the request or the server default. */
  priceSource: 'PARTNER' | 'DEFAULT';
  /** Amount targeted for this leg based purely on weight. */
  targetAmount: number;
  /** Share quantity rounded to the configured decimal places. */
  quantity: number;
  /** quantity * price — the amount that will actually be filled after rounding. */
  filledAmount: number;
}

/** When the order should be executed. */
export interface ExecutionWindow {
  marketStatus: MarketStatus;
  /** ISO-8601 timestamp (UTC) when the order should be executed. */
  executeAt: string;
  /** Human-readable explanation of the timing decision. */
  reason: string;
}

/** Persisted order record returned to callers. */
export interface OrderRecord {
  id: string;
  orderType: OrderType;
  currency: 'USD';
  portfolioName?: string;
  requestedAmount: number;
  /** Sum of all leg filledAmounts (may differ from requestedAmount due to rounding). */
  allocatedAmount: number;
  decimalPlaces: number;
  legs: OrderLeg[];
  execution: ExecutionWindow;
  createdAt: string;
}
