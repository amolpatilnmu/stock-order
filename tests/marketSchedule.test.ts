import { AppConfig } from '../src/config';
import { resolveExecutionWindow } from '../src/domain/marketSchedule';
import { DateTime } from 'luxon';

const config: AppConfig = {
  port: 3000,
  defaultStockPrice: 100,
  shareDecimalPlaces: 3,
  marketTimezone: 'America/New_York',
  marketOpen: '09:30',
  marketClose: '16:00',
};

/** Build a JS Date from a wall-clock time in the market timezone. */
function nyDate(iso: string): Date {
  return DateTime.fromISO(iso, { zone: config.marketTimezone }).toJSDate();
}

describe('resolveExecutionWindow', () => {
  it('returns OPEN and immediate execution during market hours on a weekday', () => {
    // Wednesday 2026-07-08 11:00 ET
    const now = nyDate('2026-07-08T11:00:00');
    const win = resolveExecutionWindow(config, now);
    expect(win.marketStatus).toBe('OPEN');
    expect(win.executeAt).toBe(DateTime.fromJSDate(now).toUTC().toISO());
  });

  it('schedules for today when called before the open on a weekday', () => {
    // Wednesday 2026-07-08 08:00 ET -> execute today 09:30 ET
    const now = nyDate('2026-07-08T08:00:00');
    const win = resolveExecutionWindow(config, now);
    expect(win.marketStatus).toBe('CLOSED');
    const executeAt = DateTime.fromISO(win.executeAt).setZone(config.marketTimezone);
    expect(executeAt.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-07-08 09:30');
  });

  it('schedules for next day after the close on a weekday', () => {
    // Wednesday 2026-07-08 17:00 ET -> execute Thursday 09:30 ET
    const now = nyDate('2026-07-08T17:00:00');
    const win = resolveExecutionWindow(config, now);
    const executeAt = DateTime.fromISO(win.executeAt).setZone(config.marketTimezone);
    expect(executeAt.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-07-09 09:30');
  });

  it('skips the weekend when called on Saturday', () => {
    // Saturday 2026-07-11 -> execute Monday 2026-07-13 09:30 ET
    const now = nyDate('2026-07-11T12:00:00');
    const win = resolveExecutionWindow(config, now);
    expect(win.reason).toMatch(/weekend/);
    const executeAt = DateTime.fromISO(win.executeAt).setZone(config.marketTimezone);
    expect(executeAt.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-07-13 09:30');
  });

  it('skips the weekend when called on Friday after close', () => {
    // Friday 2026-07-10 18:00 ET -> execute Monday 2026-07-13 09:30 ET
    const now = nyDate('2026-07-10T18:00:00');
    const win = resolveExecutionWindow(config, now);
    const executeAt = DateTime.fromISO(win.executeAt).setZone(config.marketTimezone);
    expect(executeAt.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-07-13 09:30');
  });

  it('exactly at close is considered closed', () => {
    const now = nyDate('2026-07-08T16:00:00');
    const win = resolveExecutionWindow(config, now);
    expect(win.marketStatus).toBe('CLOSED');
  });

  it('exactly at open is considered open', () => {
    const now = nyDate('2026-07-08T09:30:00');
    const win = resolveExecutionWindow(config, now);
    expect(win.marketStatus).toBe('OPEN');
  });
});
