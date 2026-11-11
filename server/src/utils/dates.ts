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
