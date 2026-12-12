import AppError from '../../config/errorHelpers/AppError';

export function getMinuteOfDayInTimezone(date: Date, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hours = Number(parts.find((p) => p.type === 'hour')!.value);
  const minutes = Number(parts.find((p) => p.type === 'minute')!.value);
  return hours * 60 + minutes;
}

export function isDateToday(dateStr: string, date: Date, timeZone?: string): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')!.value;
  const month = parts.find((p) => p.type === 'month')!.value;
  const day = parts.find((p) => p.type === 'day')!.value;
  return `${year}-${month}-${day}` === dateStr;
}

/**
 * Returns a UTC-midnight Date whose calendar fields match `date` in `timeZone`.
 * Use this for Prisma @db.Date fields, which store a calendar date, not a local
 * midnight instant or timezone.
 */
export function startOfDayInTimezone(date: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')!.value);
  const month = Number(parts.find((p) => p.type === 'month')!.value);
  const day = Number(parts.find((p) => p.type === 'day')!.value);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

export function addCalendarDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

/**
 * Normalize an optional Date or `YYYY-MM-DD` string into a validated calendar-date
 * key (`YYYY-MM-DD`). Throws AppError(400) on invalid input. Used by ledger date
 * range filters.
 */
export function getCalendarDate(value?: Date | string): string | undefined {
  if (value === undefined) return undefined;
  if (value instanceof Date && Number.isNaN(value.getTime())) {
    throw new AppError(400, 'Invalid date filter');
  }

  const date = value instanceof Date ? value.toISOString().slice(0, 10) : value;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new AppError(400, 'Invalid date filter');
  }

  return date;
}

/**
 * Return the absolute instant that corresponds to the start of the given calendar
 * date (`YYYY-MM-DD`) in the supplied IANA time zone. Unlike {@link startOfDayInTimezone}
 * (which takes a Date), this takes a calendar-date key and is used to compare ledger
 * transaction timestamps against a local-timezone day boundary.
 */
export function getStartOfDayInTimezone(date: string, timezone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const targetTime = Date.UTC(year, month - 1, day);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  let timestamp = targetTime;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = formatter.formatToParts(new Date(timestamp));
    const value = (type: string) => Number(parts.find((part) => part.type === type)!.value);
    const displayedTime = Date.UTC(
      value('year'),
      value('month') - 1,
      value('day'),
      value('hour'),
      value('minute'),
      value('second'),
    );
    const adjustment = targetTime - displayedTime;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }

  return new Date(timestamp);
}

/**
 * Formats a Date as a wall-clock ISO string (`YYYY-MM-DDTHH:mm:ss`) in the
 * given IANA time zone, e.g. the turf's local timezone. The database stores
 * datetimes as UTC, but the turf's `createdAt`/`updatedAt` are meant to be
 * read in its local wall-clock time.
 */
export function formatDateTimeAmPmInTimezone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')} ${get('dayPeriod')}`;
}
