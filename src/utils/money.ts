/**
 * Round a value to a fixed number of decimal places using half-up rounding,
 * avoiding the well-known binary floating point artefacts of Math.round
 * (e.g. 1.005 -> 1.00). Values are re-scaled through their exponent notation
 * before rounding.
 */
export function roundTo(value: number, decimalPlaces: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Cannot round non-finite value: ${value}`);
  }
  if (decimalPlaces < 0) {
    throw new Error(`decimalPlaces must be >= 0, received ${decimalPlaces}`);
  }
  const factor = `e${decimalPlaces}`;
  const negFactor = `e-${decimalPlaces}`;
  const shifted = Number(`${value}${factor}`);
  return Number(`${Math.round(shifted)}${negFactor}`);
}

/** Currency amounts are always rounded to 2 decimal places (cents). */
export function roundCurrency(value: number): number {
  return roundTo(value, 2);
}
