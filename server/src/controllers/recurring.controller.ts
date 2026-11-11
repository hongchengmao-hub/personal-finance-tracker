// HTTP layer for /api/recurring. validate() has already checked params and body.
import type { Request, Response } from 'express';
import * as recurringService from '../services/recurring.service.js';
import { getUserId } from '../middleware/requireAuth.js';
import type { IdParams } from '../schemas/common.schemas.js';
import type {
  CreateRecurringRuleInput,
  UpdateRecurringRuleInput,
} from '../schemas/recurring.schemas.js';

// GET /api/recurring
export async function list(req: Request, res: Response) {
  const rules = await recurringService.listRecurringRules(getUserId(req));
  res.json({ rules });
}

// POST /api/recurring
export async function create(req: Request, res: Response) {
  const rule = await recurringService.createRecurringRule(
    getUserId(req),
    req.body as CreateRecurringRuleInput,
  );
  res.status(201).json({ rule });
}

// PATCH /api/recurring/:id
export async function update(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  const rule = await recurringService.updateRecurringRule(
    getUserId(req),
    id,
    req.body as UpdateRecurringRuleInput,
  );
  res.json({ rule });
}

// DELETE /api/recurring/:id
export async function remove(req: Request, res: Response) {
  const { id } = req.params as unknown as IdParams;
  await recurringService.deleteRecurringRule(getUserId(req), id);
  res.status(204).end();
}

// POST /api/recurring/generate -> creates any transactions that are due.
// POST, not GET, because it changes data (even though repeating it is harmless).
export async function generate(req: Request, res: Response) {
  const createdCount = await recurringService.generateDueTransactions(getUserId(req));
  res.json({ createdCount });
}
