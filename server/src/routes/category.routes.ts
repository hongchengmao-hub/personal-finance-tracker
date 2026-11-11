// Category endpoints, mounted at /api/categories. All require login.
import { Router } from 'express';
import * as categoryController from '../controllers/category.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../schemas/common.schemas.js';
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from '../schemas/category.schemas.js';

export const categoryRouter = Router();

categoryRouter.use(requireAuth);

categoryRouter.get('/', validate({ query: listCategoriesQuerySchema }), categoryController.list);
categoryRouter.post('/', validate({ body: createCategorySchema }), categoryController.create);
categoryRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateCategorySchema }),
  categoryController.update,
);
categoryRouter.delete('/:id', validate({ params: idParamsSchema }), categoryController.remove);
