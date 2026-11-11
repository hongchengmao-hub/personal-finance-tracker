// Dashboard numbers, written as raw SQL.
//
// Prisma is great for CRUD, but reports like these (conditional sums, window functions,
// filling in empty months) are clearer and faster as SQL.
//
// $queryRaw with a template literal is safe from SQL injection: each ${value} is sent
// to Postgres as a separate parameter ($1, $2, ...), never pasted into the SQL text.
// (Never use $queryRawUnsafe with user input.)
//
// Postgres returns SUM() of integers as BIGINT, which arrives in JavaScript as a BigInt.
// res.json() can't serialize BigInt, so every sum goes through Number(). Cents totals
// stay far below Number.MAX_SAFE_INTEGER, so nothing is lost.
import type { TransactionType } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import { formatDateOnly, getMonthRange, shiftMonth } from '../utils/dates.js';

export type MonthlySummary = {
  month: string;
  incomeCents: number;
  expenseCents: number;
  netCashFlowCents: number;
  // Share of income left after expenses, e.g. 25.5. null when there was no income.
  savingsRatePercent: number | null;
  previousMonth: { month: string; incomeCents: number; expenseCents: number };
  // Change in spending vs. the previous month, e.g. -12.5. null if last month was 0.
  expenseChangePercent: number | null;
  // What active recurring rules add up to in a typical month.
  recurringMonthly: { incomeCents: number; expenseCents: number };
};

export type CategoryTotal = {
  categoryId: number;
  name: string;
  color: string;
  totalCents: number;
  // Share of the month's total for that type, e.g. 62.5.
  percent: number;
};

export type TrendPoint = {
  month: string;
  incomeCents: number;
  expenseCents: number;
  netCents: number;
};

export async function getMonthlySummary(userId: number, month: string): Promise<MonthlySummary> {
  const previousMonth = shiftMonth(month, -1);
  const current = getMonthRange(month);
  const previous = getMonthRange(previousMonth);

  // One pass over two months of rows. FILTER (WHERE ...) makes each SUM count only
  // the rows that match, so four totals come out of a single query.
  const totals = await prisma.$queryRaw<
    {
      income_cents: bigint;
      expense_cents: bigint;
      previous_income_cents: bigint;
      previous_expense_cents: bigint;
    }[]
  >`
    SELECT
      COALESCE(SUM(amount_cents) FILTER (WHERE type = 'INCOME' AND date >= ${formatDateOnly(current.start)}::date), 0) AS income_cents,
      COALESCE(SUM(amount_cents) FILTER (WHERE type = 'EXPENSE' AND date >= ${formatDateOnly(current.start)}::date), 0) AS expense_cents,
      COALESCE(SUM(amount_cents) FILTER (WHERE type = 'INCOME' AND date < ${formatDateOnly(current.start)}::date), 0) AS previous_income_cents,
      COALESCE(SUM(amount_cents) FILTER (WHERE type = 'EXPENSE' AND date < ${formatDateOnly(current.start)}::date), 0) AS previous_expense_cents
    FROM transactions
    WHERE user_id = ${userId}
      AND date >= ${formatDateOnly(previous.start)}::date
      AND date < ${formatDateOnly(current.end)}::date
  `;

  // Converts every active rule to a per-month amount: weekly x 52 / 12, yearly / 12.
  // A rule that ended before this month no longer counts.
  const recurring = await prisma.$queryRaw<{ type: TransactionType; monthly_cents: bigint }[]>`
    SELECT
      type,
      ROUND(SUM(
        CASE frequency
          WHEN 'WEEKLY' THEN amount_cents * 52.0 / 12
          WHEN 'MONTHLY' THEN amount_cents
          WHEN 'YEARLY' THEN amount_cents / 12.0
        END
      ))::bigint AS monthly_cents
    FROM recurring_rules
    WHERE user_id = ${userId}
      AND is_active
      AND (end_date IS NULL OR end_date >= ${formatDateOnly(current.start)}::date)
    GROUP BY type
  `;

  const row = totals[0];
  const incomeCents = Number(row.income_cents);
  const expenseCents = Number(row.expense_cents);
  const previousExpenseCents = Number(row.previous_expense_cents);

  const recurringMonthly = { incomeCents: 0, expenseCents: 0 };
  for (const recurringRow of recurring) {
    if (recurringRow.type === 'INCOME') {
      recurringMonthly.incomeCents = Number(recurringRow.monthly_cents);
    } else {
      recurringMonthly.expenseCents = Number(recurringRow.monthly_cents);
    }
  }

  return {
    month,
    incomeCents,
    expenseCents,
    netCashFlowCents: incomeCents - expenseCents,
    savingsRatePercent:
      incomeCents > 0
        ? roundToOneDecimal(((incomeCents - expenseCents) * 100) / incomeCents)
        : null,
    previousMonth: {
      month: previousMonth,
      incomeCents: Number(row.previous_income_cents),
      expenseCents: previousExpenseCents,
    },
    expenseChangePercent:
      previousExpenseCents > 0
        ? roundToOneDecimal(((expenseCents - previousExpenseCents) * 100) / previousExpenseCents)
        : null,
    recurringMonthly,
  };
}

// Spending (or income) per category for one month, biggest first, with each
// category's share of the total.
export async function getTotalsByCategory(
  userId: number,
  month: string,
  type: TransactionType,
): Promise<CategoryTotal[]> {
  const { start, end } = getMonthRange(month);

  // SUM(SUM(...)) OVER () is a window function: the inner SUM is each category's total,
  // and the outer one adds those up across all result rows (the month's grand total)
  // without collapsing them into one row. So each row can show its share in one query.
  const rows = await prisma.$queryRaw<
    { category_id: number; name: string; color: string; total_cents: bigint; percent: number }[]
  >`
    SELECT
      c.id AS category_id,
      c.name,
      c.color,
      SUM(t.amount_cents) AS total_cents,
      ROUND(SUM(t.amount_cents) * 100.0 / SUM(SUM(t.amount_cents)) OVER (), 1)::float8 AS percent
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    WHERE t.user_id = ${userId}
      AND t.type = ${type}::"TransactionType"
      AND t.date >= ${formatDateOnly(start)}::date
      AND t.date < ${formatDateOnly(end)}::date
    GROUP BY c.id, c.name, c.color
    ORDER BY total_cents DESC, c.name
  `;

  const result: CategoryTotal[] = [];
  for (const row of rows) {
    result.push({
      categoryId: row.category_id,
      name: row.name,
      color: row.color,
      totalCents: Number(row.total_cents),
      percent: row.percent,
    });
  }
  return result;
}

// Income and expenses per month for the last `months` months, ending with `endMonth`.
// Months with no transactions are included with zeros, so a chart has no gaps.
export async function getTrend(
  userId: number,
  months: number,
  endMonth: string,
): Promise<TrendPoint[]> {
  const firstMonth = shiftMonth(endMonth, -(months - 1));

  // generate_series makes one row per month, even months with no transactions.
  // LEFT JOIN keeps those empty months, and COALESCE turns their NULL sums into 0.
  // The user filter is in the ON clause, not WHERE: in WHERE it would drop the
  // empty months again (their t.user_id is NULL).
  const rows = await prisma.$queryRaw<
    { month: string; income_cents: bigint; expense_cents: bigint }[]
  >`
    WITH months AS (
      SELECT generate_series(
        ${formatDateOnly(getMonthRange(firstMonth).start)}::date,
        ${formatDateOnly(getMonthRange(endMonth).start)}::date,
        interval '1 month'
      )::date AS month_start
    )
    SELECT
      to_char(m.month_start, 'YYYY-MM') AS month,
      COALESCE(SUM(t.amount_cents) FILTER (WHERE t.type = 'INCOME'), 0) AS income_cents,
      COALESCE(SUM(t.amount_cents) FILTER (WHERE t.type = 'EXPENSE'), 0) AS expense_cents
    FROM months m
    LEFT JOIN transactions t
      ON t.user_id = ${userId}
      AND t.date >= m.month_start
      AND t.date < m.month_start + interval '1 month'
    GROUP BY m.month_start
    ORDER BY m.month_start
  `;

  const result: TrendPoint[] = [];
  for (const row of rows) {
    const incomeCents = Number(row.income_cents);
    const expenseCents = Number(row.expense_cents);
    result.push({
      month: row.month,
      incomeCents,
      expenseCents,
      netCents: incomeCents - expenseCents,
    });
  }
  return result;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
