// Business logic for budgets: one monthly spending limit per expense category,
// and "budget vs. actual" for a given month.
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../utils/AppError.js';
import { getMonthRange } from '../utils/dates.js';
import { findOwnedCategory } from './category.service.js';

const withCategory = {
  category: { select: { id: true, name: true, color: true } },
} satisfies Prisma.BudgetInclude;

type BudgetWithCategory = Prisma.BudgetGetPayload<{ include: typeof withCategory }>;

export type BudgetResponse = {
  categoryId: number;
  monthlyLimitCents: number;
  category: BudgetWithCategory['category'];
};

export type BudgetStatus = BudgetResponse & {
  spentCents: number;
  // Negative when over budget.
  remainingCents: number;
  // Rounded; can go above 100.
  percentUsed: number;
  isOverBudget: boolean;
};

export async function listBudgets(userId: number): Promise<BudgetResponse[]> {
  const budgets = await prisma.budget.findMany({
    where: { userId },
    include: withCategory,
    orderBy: { category: { name: 'asc' } },
  });

  const result: BudgetResponse[] = [];
  for (const budget of budgets) {
    result.push(toResponse(budget));
  }
  return result;
}

// Creates the budget, or changes its limit if it already exists ("upsert").
// That makes PUT idempotent: sending the same request twice gives the same result.
export async function setBudget(
  userId: number,
  categoryId: number,
  monthlyLimitCents: number,
): Promise<BudgetResponse> {
  const category = await findOwnedCategory(userId, categoryId);
  if (category.type !== 'EXPENSE') {
    throw badRequest('Budgets can only be set on expense categories');
  }

  // The unique (user_id, category_id) constraint is what the upsert looks up by.
  const budget = await prisma.budget.upsert({
    where: { userId_categoryId: { userId, categoryId } },
    create: { userId, categoryId, monthlyLimitCents },
    update: { monthlyLimitCents },
    include: withCategory,
  });
  return toResponse(budget);
}

export async function deleteBudget(userId: number, categoryId: number): Promise<void> {
  // deleteMany with userId in the filter can only ever touch this user's budget.
  const result = await prisma.budget.deleteMany({ where: { userId, categoryId } });
  if (result.count === 0) {
    throw notFound('Budget not found');
  }
}

// Budget vs. actual spending for one month, e.g. "Groceries: $350 of $500 (70%)".
export async function getBudgetStatus(
  userId: number,
  month: string,
): Promise<{ month: string; budgets: BudgetStatus[] }> {
  const budgets = await listBudgets(userId);
  const { start, end } = getMonthRange(month);

  // One query totals the month's spending per category, like:
  //   SELECT category_id, SUM(amount_cents) FROM transactions
  //   WHERE user_id = $1 AND type = 'EXPENSE' AND date >= $2 AND date < $3
  //   GROUP BY category_id
  const totals = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: { gte: start, lt: end } },
    _sum: { amountCents: true },
  });

  const spentByCategory = new Map<number, number>();
  for (const total of totals) {
    spentByCategory.set(total.categoryId, total._sum.amountCents ?? 0);
  }

  const result: BudgetStatus[] = [];
  for (const budget of budgets) {
    const spentCents = spentByCategory.get(budget.categoryId) ?? 0;
    result.push({
      ...budget,
      spentCents,
      remainingCents: budget.monthlyLimitCents - spentCents,
      percentUsed: Math.round((spentCents * 100) / budget.monthlyLimitCents),
      isOverBudget: spentCents > budget.monthlyLimitCents,
    });
  }

  return { month, budgets: result };
}

function toResponse(budget: BudgetWithCategory): BudgetResponse {
  return {
    categoryId: budget.categoryId,
    monthlyLimitCents: budget.monthlyLimitCents,
    category: budget.category,
  };
}
