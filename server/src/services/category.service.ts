// Business logic for categories. Every query includes userId, so a user can only
// ever see or change their own categories.
import type { Category, TransactionType } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, notFound } from '../utils/AppError.js';
import { isPrismaError } from '../utils/prismaErrors.js';
import type { CreateCategoryInput, UpdateCategoryInput } from '../schemas/category.schemas.js';

export type CategoryResponse = Pick<Category, 'id' | 'name' | 'type' | 'color'>;

const categoryFields = { id: true, name: true, type: true, color: true } as const;

export async function listCategories(
  userId: number,
  type?: TransactionType,
): Promise<CategoryResponse[]> {
  return prisma.category.findMany({
    // `type: undefined` means "no filter" in Prisma.
    where: { userId, type },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
    select: categoryFields,
  });
}

export async function createCategory(
  userId: number,
  input: CreateCategoryInput,
): Promise<CategoryResponse> {
  try {
    return await prisma.category.create({
      data: { userId, name: input.name, type: input.type, color: input.color },
      select: categoryFields,
    });
  } catch (error) {
    throw toDuplicateNameError(error);
  }
}

export async function updateCategory(
  userId: number,
  categoryId: number,
  input: UpdateCategoryInput,
): Promise<CategoryResponse> {
  await findOwnedCategory(userId, categoryId);

  try {
    return await prisma.category.update({
      where: { id: categoryId },
      data: { name: input.name, color: input.color },
      select: categoryFields,
    });
  } catch (error) {
    throw toDuplicateNameError(error);
  }
}

export async function deleteCategory(userId: number, categoryId: number): Promise<void> {
  await findOwnedCategory(userId, categoryId);

  try {
    // The category's budget is deleted with it (onDelete: Cascade in the schema).
    await prisma.category.delete({ where: { id: categoryId } });
  } catch (error) {
    // Transactions and recurring rules use onDelete: Restrict, so the database itself
    // refuses to delete a category that is still in use.
    if (isPrismaError(error, 'P2003')) {
      throw conflict(
        'This category is used by transactions or recurring rules. Move or delete them first.',
      );
    }
    throw error;
  }
}

// Loads a category only if it belongs to this user. Someone else's category gets
// the same 404 as a missing one, so ids of other users' data are never confirmed.
// Exported because transactions, budgets, and recurring rules all need this check.
export async function findOwnedCategory(userId: number, categoryId: number): Promise<Category> {
  const category = await prisma.category.findFirst({ where: { id: categoryId, userId } });
  if (!category) {
    throw notFound('Category not found');
  }
  return category;
}

// Same ownership check, for a categoryId sent in a request body (e.g. creating a
// transaction). The URL itself was fine, so this is a 400 on that one field, not a 404.
export async function findCategoryForBody(userId: number, categoryId: number): Promise<Category> {
  const category = await prisma.category.findFirst({ where: { id: categoryId, userId } });
  if (!category) {
    throw badRequest('Invalid request', [
      { location: 'body', path: 'categoryId', message: 'Category not found' },
    ]);
  }
  return category;
}

// The unique (user_id, name, type) constraint blocks two categories with the same name.
function toDuplicateNameError(error: unknown) {
  if (isPrismaError(error, 'P2002')) {
    return conflict('You already have a category with this name');
  }
  return error;
}
