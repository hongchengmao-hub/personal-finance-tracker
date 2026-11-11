// Zod schemas for /api/transactions.
//
// There is no "type" field in the body: a transaction always takes the type of its
// category (a "Groceries" transaction is an expense), so the two can never disagree.
import { z } from 'zod';
import {
  amountCentsSchema,
  dateOnlySchema,
  paginationQuerySchema,
  transactionTypeSchema,
} from './common.schemas.js';

const transactionFields = {
  categoryId: z.number().int().positive(),
  amountCents: amountCentsSchema,
  date: dateOnlySchema,
  description: z.string().trim().min(1, 'Description is required').max(255),
  // null clears the note on update.
  note: z.string().trim().max(1000).nullable().optional(),
};

export const createTransactionSchema = z.object(transactionFields);

// Every field is optional on update, but at least one must be sent.
export const updateTransactionSchema = z
  .strictObject(transactionFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' });

export const TRANSACTION_SORTS = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc'] as const;

export const listTransactionsQuerySchema = paginationQuerySchema
  .extend({
    // Both ends are inclusive: from=2026-11-01&to=2026-11-30 is all of November.
    from: dateOnlySchema.optional(),
    to: dateOnlySchema.optional(),
    categoryId: z.coerce.number().int().positive().optional(),
    type: transactionTypeSchema.optional(),
    sort: z.enum(TRANSACTION_SORTS).default('date_desc'),
  })
  // "YYYY-MM-DD" strings sort the same way as the dates they represent.
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: '"from" must be on or before "to"',
    path: ['from'],
  });

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type TransactionSort = (typeof TRANSACTION_SORTS)[number];
