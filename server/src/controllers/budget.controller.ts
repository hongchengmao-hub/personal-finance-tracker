// HTTP layer for /api/budgets. validate() has already checked params, query and body.
import type { Request, Response } from 'express';
import * as budgetService from '../services/budget.service.js';
import { getUserId } from '../middleware/requireAuth.js';
import type { BudgetParams, BudgetStatusQuery, SetBudgetInput } from '../schemas/budget.schemas.js';

// GET /api/budgets
export async function list(req: Request, res: Response) {
  const budgets = await budgetService.listBudgets(getUserId(req));
  res.json({ budgets });
}

// GET /api/budgets/status?month=2026-11
export async function status(req: Request, res: Response) {
  const { month } = req.query as unknown as BudgetStatusQuery;
  const result = await budgetService.getBudgetStatus(getUserId(req), month);
  res.json(result);
}

// PUT /api/budgets/:categoryId -> 200 whether it was created or updated.
export async function set(req: Request, res: Response) {
  const { categoryId } = req.params as unknown as BudgetParams;
  const { monthlyLimitCents } = req.body as SetBudgetInput;
  const budget = await budgetService.setBudget(getUserId(req), categoryId, monthlyLimitCents);
  res.json({ budget });
}

// DELETE /api/budgets/:categoryId
export async function remove(req: Request, res: Response) {
  const { categoryId } = req.params as unknown as BudgetParams;
  await budgetService.deleteBudget(getUserId(req), categoryId);
  res.status(204).end();
}
