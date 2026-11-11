// Business logic for transactions. Every query is scoped by userId.
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { notFound } from '../utils/AppError.js';
import { formatDateOnly, parseDateOnly } from '../utils/dates.js';
import { buildPagination, getSkip, type Pagination } from '../utils/pagination.js';
import { findCategoryForBody } from './category.service.js';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  TransactionSort,
  UpdateTransactionInput,
} from '../schemas/transaction.schemas.js';

// Load each transaction's category in the same query. Without this, showing a list of
// 20 transactions with their category names would take 1 + 20 queries (the N+1 problem).
const withCategory = {
  category: { select: { id: true, name: true, color: true } },
} satisfies Prisma.TransactionInclude;

type TransactionWithCategory = Prisma.TransactionGetPayload<{ include: typeof withCategory }>;

export type TransactionResponse = {
  id: number;
  type: TransactionWithCategory['type'];
  amountCents: number;
  date: string;
  description: string;
  note: string | null;
  recurringRuleId: number | null;
  category: TransactionWithCategory['category'];
  createdAt: Date;
  updatedAt: Date;
};

export async function listTransactions(
  userId: number,
  query: ListTransactionsQuery,
): Promise<{ transactions: TransactionResponse[]; pagination: Pagination }> {
  // Undefined values mean "no filter", so only the filters actually sent apply.
  const where: Prisma.TransactionWhereInput = {
    userId,
    type: query.type,
    categoryId: query.categoryId,
    date: {
      gte: query.from ? parseDateOnly(query.from) : undefined,
      lte: query.to ? parseDateOnly(query.to) : undefined,
    },
  };

  // Run both queries in one database transaction, so the total matches the page.
  const [rows, total] = await prisma.$transaction([
    prisma.transaction.findMany({
      where,
      include: withCategory,
      orderBy: getOrderBy(query.sort),
      skip: getSkip(query.page, query.limit),
      take: query.limit,
    }),
    prisma.transaction.count({ where }),
  ]);

  const transactions: TransactionResponse[] = [];
  for (const row of rows) {
    transactions.push(toResponse(row));
  }

  return { transactions, pagination: buildPagination(query.page, query.limit, total) };
}

export async function getTransaction(
  userId: number,
  transactionId: number,
): Promise<TransactionResponse> {
  return toResponse(await findOwnedTransaction(userId, transactionId));
}

export async function createTransaction(
  userId: number,
  input: CreateTransactionInput,
): Promise<TransactionResponse> {
  const category = await findCategoryForBody(userId, input.categoryId);

  const created = await prisma.transaction.create({
    data: {
      userId,
      categoryId: category.id,
      type: category.type,
      amountCents: input.amountCents,
      date: parseDateOnly(input.date),
      description: input.description,
      note: input.note ?? null,
    },
    include: withCategory,
  });
  return toResponse(created);
}

export async function updateTransaction(
  userId: number,
  transactionId: number,
  input: UpdateTransactionInput,
): Promise<TransactionResponse> {
  await findOwnedTransaction(userId, transactionId);

  const data: Prisma.TransactionUncheckedUpdateInput = {
    amountCents: input.amountCents,
    description: input.description,
    note: input.note,
    date: input.date ? parseDateOnly(input.date) : undefined,
  };

  // Moving to another category also moves to that category's type.
  if (input.categoryId !== undefined) {
    const category = await findCategoryForBody(userId, input.categoryId);
    data.categoryId = category.id;
    data.type = category.type;
  }

  const updated = await prisma.transaction.update({
    where: { id: transactionId },
    data,
    include: withCategory,
  });
  return toResponse(updated);
}

export async function deleteTransaction(userId: number, transactionId: number): Promise<void> {
  await findOwnedTransaction(userId, transactionId);
  await prisma.transaction.delete({ where: { id: transactionId } });
}

// Another user's transaction gets the same 404 as a missing one. Ids are guessable
// auto-increment numbers, so this check is what stops users reading each other's data.
async function findOwnedTransaction(
  userId: number,
  transactionId: number,
): Promise<TransactionWithCategory> {
  const transaction = await prisma.transaction.findFirst({
    where: { id: transactionId, userId },
    include: withCategory,
  });
  if (!transaction) {
    throw notFound('Transaction not found');
  }
  return transaction;
}

function getOrderBy(sort: TransactionSort): Prisma.TransactionOrderByWithRelationInput[] {
  // The id is a tie-breaker: without it, rows with the same date could swap places
  // between requests and show up on two pages (or on none).
  if (sort === 'date_asc') {
    return [{ date: 'asc' }, { id: 'asc' }];
  }
  if (sort === 'amount_desc') {
    return [{ amountCents: 'desc' }, { id: 'desc' }];
  }
  if (sort === 'amount_asc') {
    return [{ amountCents: 'asc' }, { id: 'asc' }];
  }
  return [{ date: 'desc' }, { id: 'desc' }];
}

function toResponse(row: TransactionWithCategory): TransactionResponse {
  return {
    id: row.id,
    type: row.type,
    amountCents: row.amountCents,
    date: formatDateOnly(row.date),
    description: row.description,
    note: row.note,
    recurringRuleId: row.recurringRuleId,
    category: row.category,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
