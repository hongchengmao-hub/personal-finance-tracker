// Zod schemas for /api/recurring.
//
// Like transactions, a rule takes its type (expense or income) from its category.
// Frequency and start date can't change after creation, because nextDueDate is
// calculated from them; to change the schedule, delete the rule and create a new one.
import { z } from 'zod';
import { Frequency } from '../generated/prisma/enums.js';
import { amountCentsSchema, dateOnlySchema } from './common.schemas.js';

const descriptionSchema = z.string().trim().min(1, 'Description is required').max(255);

export const createRecurringRuleSchema = z
  .object({
    categoryId: z.number().int().positive(),
    amountCents: amountCentsSchema,
    description: descriptionSchema,
    frequency: z.enum(Frequency),
    startDate: dateOnlySchema,
    // null or missing = repeats forever.
    endDate: dateOnlySchema.nullable().optional(),
  })
  .refine((body) => !body.endDate || body.endDate >= body.startDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  });

export const updateRecurringRuleSchema = z
  .strictObject({
    categoryId: z.number().int().positive().optional(),
    amountCents: amountCentsSchema.optional(),
    description: descriptionSchema.optional(),
    endDate: dateOnlySchema.nullable().optional(),
    // false pauses the rule: nothing is generated until it is turned back on.
    isActive: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one field' });

export type CreateRecurringRuleInput = z.infer<typeof createRecurringRuleSchema>;
export type UpdateRecurringRuleInput = z.infer<typeof updateRecurringRuleSchema>;
