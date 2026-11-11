// Recurring rule endpoints, mounted at /api/recurring. All require login.
import { Router } from 'express';
import * as recurringController from '../controllers/recurring.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../schemas/common.schemas.js';
import {
  createRecurringRuleSchema,
  updateRecurringRuleSchema,
} from '../schemas/recurring.schemas.js';

export const recurringRouter = Router();

recurringRouter.use(requireAuth);

recurringRouter.get('/', recurringController.list);
recurringRouter.post(
  '/',
  validate({ body: createRecurringRuleSchema }),
  recurringController.create,
);
recurringRouter.post('/generate', recurringController.generate);
recurringRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateRecurringRuleSchema }),
  recurringController.update,
);
recurringRouter.delete('/:id', validate({ params: idParamsSchema }), recurringController.remove);
