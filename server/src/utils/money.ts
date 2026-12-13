// Money helpers. The database stores integer cents; people (and the AI model) think
// in dollars. Converting only at these edges keeps every calculation in exact cents.

// 1250 -> 12.5
export function centsToDollars(cents: number): number {
  return cents / 100;
}

// 12.5 -> 1250. Math.round fixes float noise: 4.35 * 100 is 434.99999999999994.
export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// 1250 -> "$12.50"
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}
