export interface AppConfig {
  port: number;
  /** Fallback price used when a holding does not carry an explicit market price. */
  defaultStockPrice: number;
  /** Decimal places allowed for share quantities. Configurable per the spec. */
  shareDecimalPlaces: number;
  /** IANA timezone the market operates in. */
  marketTimezone: string;
  /** Market open time in "HH:mm" (24h) in the market timezone. */
  marketOpen: string;
  /** Market close time in "HH:mm" (24h) in the market timezone. */
  marketClose: string;
}

function parseIntEnv(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value)) {
    throw new Error(`Invalid integer value for env var ${name}: "${raw}"`);
  }
  return value;
}

function parseFloatEnv(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseFloat(raw);
  if (Number.isNaN(value)) {
    throw new Error(`Invalid number value for env var ${name}: "${raw}"`);
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const shareDecimalPlaces = parseIntEnv(env, 'SHARE_DECIMAL_PLACES', 3);
  if (shareDecimalPlaces < 0 || shareDecimalPlaces > 12) {
    throw new Error('SHARE_DECIMAL_PLACES must be between 0 and 12');
  }

  const defaultStockPrice = parseFloatEnv(env, 'DEFAULT_STOCK_PRICE', 100);
  if (defaultStockPrice <= 0) {
    throw new Error('DEFAULT_STOCK_PRICE must be greater than 0');
  }

  return {
    port: parseIntEnv(env, 'PORT', 3000),
    defaultStockPrice,
    shareDecimalPlaces,
    marketTimezone: env.MARKET_TIMEZONE?.trim() || 'America/New_York',
    marketOpen: env.MARKET_OPEN?.trim() || '09:30',
    marketClose: env.MARKET_CLOSE?.trim() || '16:00',
  };
}

export const config: AppConfig = loadConfig();
