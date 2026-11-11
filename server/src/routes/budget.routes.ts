// Budget endpoints, mounted at /api/budgets. All require login.
import { Router } from 'express';
import * as budgetController from '../controllers/budget.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  budgetParamsSchema,
  budgetStatusQuerySchema,
  setBudgetSchema,
} from '../schemas/budget.schemas.js';

export const budgetRouter = Router();

budgetRouter.use(requireAuth);

budgetRouter.get('/', budgetController.list);
budgetRouter.get('/status', validate({ query: budgetStatusQuerySchema }), budgetController.status);
budgetRouter.put(
  '/:categoryId',
  validate({ params: budgetParamsSchema, body: setBudgetSchema }),
  budgetController.set,
);
budgetRouter.delete(
  '/:categoryId',
  validate({ params: budgetParamsSchema }),
  budgetController.remove,
);
