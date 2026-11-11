// Test helpers that look up or create data directly in the test database.
import { prisma } from '../../src/lib/prisma.js';

// Every registered user has the default categories, so tests can look one up by name.
export async function getCategoryId(userId: number, name: string): Promise<number> {
  const category = await prisma.category.findFirstOrThrow({ where: { userId, name } });
  return category.id;
}
