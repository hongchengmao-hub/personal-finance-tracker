// Zod schemas for /api/insights. Months default to the current month.
import { z } from 'zod';
import { monthSchema, transactionTypeSchema } from './common.schemas.js';
import { currentMonth } from '../utils/dates.js';

export const monthQuerySchema = z.object({
  month: monthSchema.default(currentMonth),
});

export const byCategoryQuerySchema = monthQuerySchema.extend({
  type: transactionTypeSchema.default('EXPENSE'),
});

export const trendQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(12),
  // The last month shown; the trend covers the `months` months up to and including it.
  endMonth: monthSchema.default(currentMonth),
});

export type MonthQuery = z.infer<typeof monthQuerySchema>;
export type ByCategoryQuery = z.infer<typeof byCategoryQuerySchema>;
export type TrendQuery = z.infer<typeof trendQuerySchema>;
