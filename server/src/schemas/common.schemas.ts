// Small Zod schemas shared by several resources.
import { z } from 'zod';
import { TransactionType } from '../generated/prisma/enums.js';

// For routes like /api/categories/:id. URL params arrive as strings, so coerce "7" -> 7.
export const idParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export type IdParams = z.infer<typeof idParamsSchema>;

// 'EXPENSE' | 'INCOME', taken from the Prisma enum so the two can't drift apart.
export const transactionTypeSchema = z.enum(TransactionType);

// A calendar date with no time, e.g. "2026-11-10".
export const dateOnlySchema = z.iso.date('Use the format YYYY-MM-DD');

// A calendar month, e.g. "2026-11".
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the format YYYY-MM');

// ?page=2&limit=20 on list endpoints. The max limit stops one request from
// asking for the whole table.
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Money in integer cents, e.g. 1250 = $12.50. The cap ($10M) keeps values well
// inside Postgres's INTEGER range.
export const amountCentsSchema = z
  .number()
  .int('Amount must be a whole number of cents')
  .positive('Amount must be greater than 0')
  .max(1_000_000_000, 'Amount is too large');
