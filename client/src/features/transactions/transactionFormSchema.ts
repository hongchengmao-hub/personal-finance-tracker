// The add/edit form. Inputs hold text (the amount is "12.50" while you type), so the
// schema checks text, and toTransactionInput() turns it into what the API expects.
import { z } from 'zod';
import type { Transaction, TransactionInput } from '../../api/transactions';
import { amountTextSchema } from '../../lib/amountField';
import { centsToDollarInput, parseDollarsToCents } from '../../lib/money';

export const transactionFormSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Enter a description')
    .max(255, 'Keep it under 255 characters'),
  amount: amountTextSchema,
  date: z.iso.date('Pick a date'),
  categoryId: z.string().min(1, 'Pick a category'),
  note: z.string().trim().max(1000, 'Keep the note under 1,000 characters'),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;

// Form text -> API body. Only called after the schema passed, so the amount parses.
export function toTransactionInput(values: TransactionFormValues): TransactionInput {
  return {
    description: values.description,
    amountCents: parseDollarsToCents(values.amount) ?? 0,
    date: values.date,
    categoryId: Number(values.categoryId),
    // An empty note is sent as null, which also clears an old note on edit.
    note: values.note === '' ? null : values.note,
  };
}

// API data -> form text, to fill the form when editing.
export function toFormValues(transaction: Transaction): TransactionFormValues {
  return {
    description: transaction.description,
    amount: centsToDollarInput(transaction.amountCents),
    date: transaction.date,
    categoryId: String(transaction.category.id),
    note: transaction.note ?? '',
  };
}
