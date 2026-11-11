// Dashboard insight endpoints, mounted at /api/insights. All require login.
import { Router } from 'express';
import * as insightController from '../controllers/insight.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  byCategoryQuerySchema,
  monthQuerySchema,
  trendQuerySchema,
} from '../schemas/insight.schemas.js';

export const insightRouter = Router();

insightRouter.use(requireAuth);

insightRouter.get('/summary', validate({ query: monthQuerySchema }), insightController.summary);
insightRouter.get(
  '/by-category',
  validate({ query: byCategoryQuerySchema }),
  insightController.byCategory,
);
insightRouter.get('/trend', validate({ query: trendQuerySchema }), insightController.trend);
