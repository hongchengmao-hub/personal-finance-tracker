// The Zod rule for a money input (transactions, budgets, recurring rules). The input
// holds text like "12.50"; this checks that it is a valid, positive amount.
import { z } from 'zod';
import { parseDollarsToCents } from './money';

// The server's limit ($10M, in cents), so the form catches it before the API does.
const MAX_AMOUNT_CENTS = 1_000_000_000;

export const amountTextSchema = z
  .string()
  .trim()
  .min(1, 'Enter an amount')
  .refine((text) => parseDollarsToCents(text) !== null, 'Enter an amount like 12.50')
  .refine((text) => (parseDollarsToCents(text) ?? 1) > 0, 'The amount must be more than $0')
  .refine(
    (text) => (parseDollarsToCents(text) ?? 0) <= MAX_AMOUNT_CENTS,
    'The amount is too large',
  );
