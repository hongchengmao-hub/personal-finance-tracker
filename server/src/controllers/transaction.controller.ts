// HTTP layer for /api/transactions. validate() has already checked params, query and body.
import type { Request, Response } from 'express';
import * as transactionService from '../services/transaction.service.js';
import { getUserId } from '../middleware/requireAuth.js';
import type { IdParams } from '../schemas/common.schemas.js';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  UpdateTransactionInput,
} from '../schemas/transaction.schemas.js';

// GET /api/transactions?page=&limit=&from=&to=&categoryId=&type=&sort=
export async function list(req: Request, res: Response) {
  const result = await transactionService.listTransactions(
    getUserId(req),
    req.query as unknown as ListTransactionsQuery,
  );
  res.json(result);
}

// GET /api/transactions/:id
export async function getOne(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  const transaction = await transactionService.getTransaction(getUserId(req), id);
  res.json({ transaction });
}

// POST /api/transactions
export async function create(req: Request, res: Response) {
  const transaction = await transactionService.createTransaction(
    getUserId(req),
    req.body as CreateTransactionInput,
  );
  res.status(201).json({ transaction });
}

// PATCH /api/transactions/:id
export async function update(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  const transaction = await transactionService.updateTransaction(
    getUserId(req),
    id,
    req.body as UpdateTransactionInput,
  );
  res.json({ transaction });
}

// DELETE /api/transactions/:id
export async function remove(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  await transactionService.deleteTransaction(getUserId(req), id);
  res.status(204).end();
}
