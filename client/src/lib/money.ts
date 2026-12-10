// Money helpers. The API stores money as whole cents (1250 = $12.50), because
// decimals like 0.1 + 0.2 can't be stored exactly as floating point numbers.
// The UI shows and accepts dollars, so these convert between the two.

const dollarFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// 123456 -> "$1,234.56"
export function formatCents(cents: number): string {
  return dollarFormat.format(cents / 100);
}

// What the user typed -> cents, or null if it isn't a valid amount.
// "12.5" -> 1250, "$1,234.56" -> 123456, "12.345" -> null.
//
// It works on the text, not with parseFloat(...) * 100, so there is no rounding:
// parseFloat("4.35") * 100 is 434.99999999999994.
export function parseDollarsToCents(text: string): number | null {
  const cleaned = text.trim().replace(/[$,\s]/g, '');
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) {
    return null;
  }
  const dollars = Number(match[1]);
  const cents = Number((match[2] ?? '').padEnd(2, '0'));
  return dollars * 100 + cents;
}

// 1250 -> "12.50", to fill the amount input when editing.
export function centsToDollarInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

const compactDollarFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

// 585000 -> "$5.9K". For chart axes, where full amounts don't fit.
export function formatCentsCompact(cents: number): string {
  return compactDollarFormat.format(cents / 100);
}
