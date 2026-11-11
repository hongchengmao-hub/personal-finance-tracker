// Zod schemas for /api/categories.
import { z } from 'zod';
import { transactionTypeSchema } from './common.schemas.js';

const nameSchema = z.string().trim().min(1, 'Name is required').max(50);
const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a hex code like #4F46E5');

export const createCategorySchema = z.object({
  name: nameSchema,
  type: transactionTypeSchema,
  color: colorSchema,
});

// Only name and color can change. The type is fixed after creation, because the
// category's transactions all have that type. strictObject rejects unknown keys
// (like "type") with a 400 instead of silently ignoring them.
export const updateCategorySchema = z
  .strictObject({
    name: nameSchema.optional(),
    color: colorSchema.optional(),
  })
  .refine((body) => body.name !== undefined || body.color !== undefined, {
    message: 'Send at least one of: name, color',
  });

export const listCategoriesQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
