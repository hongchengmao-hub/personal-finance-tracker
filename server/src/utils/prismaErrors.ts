// Checks whether an error is a specific Prisma database error, so services can turn
// it into a friendlier message than the generic one in errorHandler.
//   P2002 = unique constraint failed (duplicate value)
//   P2003 = foreign key constraint failed (row is still referenced elsewhere)
import { Prisma } from '../generated/prisma/client.js';

export function isPrismaError(error: unknown, code: 'P2002' | 'P2003'): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
