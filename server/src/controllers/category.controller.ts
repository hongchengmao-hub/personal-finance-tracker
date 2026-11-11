// HTTP layer for /api/categories. validate() has already checked params, query and body.
import type { Request, Response } from 'express';
import * as categoryService from '../services/category.service.js';
import { getUserId } from '../middleware/requireAuth.js';
import type { IdParams } from '../schemas/common.schemas.js';
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from '../schemas/category.schemas.js';

// GET /api/categories?type=EXPENSE
export async function list(req: Request, res: Response) {
  const query = req.query as ListCategoriesQuery;
  const categories = await categoryService.listCategories(getUserId(req), query.type);
  res.json({ categories });
}

// POST /api/categories
export async function create(req: Request, res: Response) {
  const category = await categoryService.createCategory(
    getUserId(req),
    req.body as CreateCategoryInput,
  );
  res.status(201).json({ category });
}

// PATCH /api/categories/:id
export async function update(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  const category = await categoryService.updateCategory(
    getUserId(req),
    id,
    req.body as UpdateCategoryInput,
  );
  res.json({ category });
}

// DELETE /api/categories/:id
export async function remove(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  await categoryService.deleteCategory(getUserId(req), id);
  res.status(204).end();
}
