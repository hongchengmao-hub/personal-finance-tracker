// Transaction endpoints, mounted at /api/transactions. All require login.
import { Router } from 'express';
import * as transactionController from '../controllers/transaction.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../schemas/common.schemas.js';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '../schemas/transaction.schemas.js';

export const transactionRouter = Router();

transactionRouter.use(requireAuth);

transactionRouter.get(
  '/',
  validate({ query: listTransactionsQuerySchema }),
  transactionController.list,
);
transactionRouter.post(
  '/',
  validate({ body: createTransactionSchema }),
  transactionController.create,
);
transactionRouter.get('/:id', validate({ params: idParamsSchema }), transactionController.getOne);
transactionRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateTransactionSchema }),
  transactionController.update,
);
transactionRouter.delete(
  '/:id',
  validate({ params: idParamsSchema }),
  transactionController.remove,
);
