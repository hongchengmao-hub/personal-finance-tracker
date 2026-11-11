// Helpers for calendar dates (no time, no time zone).
//
// Dates are stored as Postgres DATE. Prisma gives them to us as JavaScript Date
// objects at midnight UTC, so all date math here uses the UTC methods. Using the
// local-time methods would shift dates by a day on machines in other time zones.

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
