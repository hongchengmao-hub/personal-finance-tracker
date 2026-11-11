// Zod schemas for /api/budgets.
//
// A budget is identified by its category (one budget per category), so the URL uses
// the category id: PUT /api/budgets/12 sets the limit for category 12.
import { z } from 'zod';
import { amountCentsSchema, monthSchema } from './common.schemas.js';
import { currentMonth } from '../utils/dates.js';

export const budgetParamsSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
});

export const setBudgetSchema = z.object({
  monthlyLimitCents: amountCentsSchema,
});

export const budgetStatusQuerySchema = z.object({
  // A function default runs on each request, so it is always the current month.
  month: monthSchema.default(currentMonth),
});

export type BudgetParams = z.infer<typeof budgetParamsSchema>;
export type SetBudgetInput = z.infer<typeof setBudgetSchema>;
export type BudgetStatusQuery = z.infer<typeof budgetStatusQuerySchema>;
