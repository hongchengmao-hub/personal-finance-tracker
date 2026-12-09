// Date helpers. The API sends dates as "YYYY-MM-DD" with no time or time zone.
//
// new Date("2026-11-05") would read that as midnight UTC, which in New York is still
// Nov 4. So we format it as a UTC date, and build "today" from the local calendar.

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

// "2026-11-05" -> "Nov 5, 2026"
export function formatDate(dateOnly: string): string {
  return dateFormat.format(new Date(`${dateOnly}T00:00:00Z`));
}

// Today's date on the user's own calendar, as "YYYY-MM-DD".
export function todayDateOnly(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

// This month on the user's own calendar, as "YYYY-MM".
export function currentMonth(): string {
  return todayDateOnly().slice(0, 7);
}

// ("2026-01", -1) -> "2025-12". Works in whole months, so no day-of-month surprises.
export function shiftMonth(month: string, change: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const totalMonths = year * 12 + (monthNumber - 1) + change;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, '0')}`;
}

const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

// "2026-11" -> "November 2026"
export function formatMonth(month: string): string {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`));
}
