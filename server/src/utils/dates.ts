// Helpers for calendar dates (no time, no time zone).
//
// Dates are stored as Postgres DATE. Prisma gives them to us as JavaScript Date
// objects at midnight UTC, so all date math here uses the UTC methods. Using the
// local-time methods would shift dates by a day on machines in other time zones.
import type { Frequency } from '../generated/prisma/enums.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// "2026-11-10" -> Date at 2026-11-10T00:00:00Z
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

// Date -> "2026-11-10"
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Today's date at midnight UTC. The server decides "today" in UTC, so near midnight it
// can differ from the user's local date by one day.
export function todayUtc(): Date {
  return parseDateOnly(new Date().toISOString().slice(0, 10));
}

// The current month as "2026-11".
export function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

// "2026-11" -> { start: Nov 1, end: Dec 1 }.
// The end is exclusive: query with `date >= start AND date < end`. That avoids having
// to know whether a month has 28, 30 or 31 days.
export function getMonthRange(month: string): { start: Date; end: Date } {
  const [year, monthNumber] = month.split('-').map(Number);
  // Date.UTC months are 0-based, so monthNumber (1-based) is already "next month".
  // December rolls over into January of the next year automatically.
  return {
    start: new Date(Date.UTC(year, monthNumber - 1, 1)),
    end: new Date(Date.UTC(year, monthNumber, 1)),
  };
}

// Moves a "YYYY-MM" month by a number of months: shiftMonth('2026-11', -11) -> '2025-12'.
export function shiftMonth(month: string, monthsToAdd: number): string {
  const { start } = getMonthRange(month);
  const shifted = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + monthsToAdd, 1));
  return shifted.toISOString().slice(0, 7);
}

// The date a recurring rule is due after `current`.
//
// `anchorDay` is the day of the month the rule started on. Monthly and yearly rules
// aim for that day every time and fall back to the month's last day when it doesn't
// exist. So a rule started on Jan 31 goes Jan 31 -> Feb 28 -> Mar 31 -> Apr 30.
// Adding "one month" to the previous date instead would drift to the 28th for good.
export function getNextOccurrence(current: Date, frequency: Frequency, anchorDay: number): Date {
  if (frequency === 'WEEKLY') {
    // UTC has no daylight saving changes, so a week is always exactly 7 * 24 hours.
    return new Date(current.getTime() + 7 * ONE_DAY_MS);
  }

  const monthsToAdd = frequency === 'MONTHLY' ? 1 : 12;
  const year = current.getUTCFullYear();
  // May go past 11 (December); Date.UTC rolls that over into the next year.
  const month = current.getUTCMonth() + monthsToAdd;

  // Day 0 of the following month is the last day of this month.
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(anchorDay, daysInMonth)));
}
