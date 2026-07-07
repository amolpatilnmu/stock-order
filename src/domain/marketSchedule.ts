import { DateTime, WeekdayNumbers } from 'luxon';
import { AppConfig } from '../config';
import { ExecutionWindow } from './types';

// Luxon weekday numbers: Monday = 1 ... Sunday = 7. Markets trade Mon-Fri.
const FIRST_TRADING_DAY: WeekdayNumbers = 1;
const LAST_TRADING_DAY: WeekdayNumbers = 5;

interface TimeOfDay {
  hour: number;
  minute: number;
}

function parseTimeOfDay(value: string): TimeOfDay {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid time format "${value}", expected HH:mm`);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    throw new Error(`Invalid time "${value}"`);
  }
  return { hour, minute };
}

function isTradingDay(dt: DateTime): boolean {
  return dt.weekday >= FIRST_TRADING_DAY && dt.weekday <= LAST_TRADING_DAY;
}

function atTime(dt: DateTime, time: TimeOfDay): DateTime {
  return dt.set({ hour: time.hour, minute: time.minute, second: 0, millisecond: 0 });
}

/**
 * Determines when an order should be executed given the market schedule.
 *
 * - If the market is currently open, the order executes immediately ("now").
 * - Otherwise it executes at the next market open (skipping weekends and any
 *   time after today's close).
 *
 * `now` is injectable to keep the logic deterministic and testable.
 */
export function resolveExecutionWindow(config: AppConfig, now: Date = new Date()): ExecutionWindow {
  const open = parseTimeOfDay(config.marketOpen);
  const close = parseTimeOfDay(config.marketClose);

  const zoned = DateTime.fromJSDate(now, { zone: config.marketTimezone });
  const openToday = atTime(zoned, open);
  const closeToday = atTime(zoned, close);

  if (isTradingDay(zoned) && zoned >= openToday && zoned < closeToday) {
    return {
      marketStatus: 'OPEN',
      executeAt: zoned.toUTC().toISO() as string,
      reason: 'Market is open; order will be executed immediately.',
    };
  }

  // Find the next open. If we are before today's open on a trading day, use today.
  let candidate =
    isTradingDay(zoned) && zoned < openToday ? zoned : zoned.plus({ days: 1 });

  while (!isTradingDay(candidate)) {
    candidate = candidate.plus({ days: 1 });
  }

  const nextOpen = atTime(candidate, open);
  const reason = !isTradingDay(zoned)
    ? 'Market is closed for the weekend; order will be executed at the next market open.'
    : 'Market is closed; order will be executed at the next market open.';

  return {
    marketStatus: 'CLOSED',
    executeAt: nextOpen.toUTC().toISO() as string,
    reason,
  };
}
