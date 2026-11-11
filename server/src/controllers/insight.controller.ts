// HTTP layer for /api/insights. validate() has already checked the query strings.
import type { Request, Response } from 'express';
import * as insightService from '../services/insight.service.js';
import { getUserId } from '../middleware/requireAuth.js';
import type { ByCategoryQuery, MonthQuery, TrendQuery } from '../schemas/insight.schemas.js';

// GET /api/insights/summary?month=2026-11
export async function summary(req: Request, res: Response) {
  const { month } = req.query as unknown as MonthQuery;
  const result = await insightService.getMonthlySummary(getUserId(req), month);
  res.json(result);
}

// GET /api/insights/by-category?month=2026-11&type=EXPENSE
export async function byCategory(req: Request, res: Response) {
  const { month, type } = req.query as unknown as ByCategoryQuery;
  const categories = await insightService.getTotalsByCategory(getUserId(req), month, type);
  res.json({ month, type, categories });
}

// GET /api/insights/trend?months=12&endMonth=2026-11
export async function trend(req: Request, res: Response) {
  const { months, endMonth } = req.query as unknown as TrendQuery;
  const points = await insightService.getTrend(getUserId(req), months, endMonth);
  res.json({ months: points });
}
