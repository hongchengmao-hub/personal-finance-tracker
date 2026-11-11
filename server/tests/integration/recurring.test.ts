// Tests for /api/recurring and for generating transactions from due rules.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { generateDueTransactions, generateForRule } from '../../src/services/recurring.service.js';
import { formatDateOnly, parseDateOnly } from '../../src/utils/dates.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser, type Agent, type TestUser } from '../helpers/auth.js';
import { getCategoryId } from '../helpers/fixtures.js';

const app = createApp();

let agent: Agent;
let user: TestUser;
let housingId: number;

beforeEach(async () => {
  await resetDatabase();
  ({ agent, user } = await createLoggedInUser(app));
  housingId = await getCategoryId(user.id, 'Housing');
});

afterAll(async () => {
  await prisma.$disconnect();
});

const rentBody = () => ({
  categoryId: housingId,
  amountCents: 150000,
  description: 'Rent',
  frequency: 'MONTHLY',
  startDate: '2026-01-31',
});

async function createRule(body: object): Promise<number> {
  const response = await agent.post('/api/recurring').send(body);
  expect(response.status).toBe(201);
  return response.body.rule.id;
}

// Dates of the user's generated transactions, oldest first.
async function generatedDates(): Promise<string[]> {
  const rows = await prisma.transaction.findMany({
    where: { userId: user.id },
    orderBy: { date: 'asc' },
  });
  const dates = [];
  for (const row of rows) {
    dates.push(formatDateOnly(row.date));
  }
  return dates;
}

describe('POST /api/recurring', () => {
  it('creates a rule that is first due on its start date', async () => {
    const response = await agent.post('/api/recurring').send(rentBody());

    expect(response.status).toBe(201);
    expect(response.body.rule).toMatchObject({
      type: 'EXPENSE',
      frequency: 'MONTHLY',
      startDate: '2026-01-31',
      nextDueDate: '2026-01-31',
      endDate: null,
      isActive: true,
      category: { name: 'Housing' },
    });
  });

  it('returns 400 when the end date is before the start date', async () => {
    const response = await agent
      .post('/api/recurring')
      .send({ ...rentBody(), endDate: '2026-01-01' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].path).toBe('endDate');
  });

  it('returns 400 for an unknown frequency', async () => {
    await agent
      .post('/api/recurring')
      .send({ ...rentBody(), frequency: 'DAILY' })
      .expect(400);
  });
});

describe('managing rules', () => {
  let ruleId: number;

  beforeEach(async () => {
    ruleId = await createRule(rentBody());
  });

  it('lists the user’s rules', async () => {
    const response = await agent.get('/api/recurring');

    expect(response.body.rules).toHaveLength(1);
  });

  it('pauses a rule and changes its amount', async () => {
    const response = await agent
      .patch(`/api/recurring/${ruleId}`)
      .send({ isActive: false, amountCents: 160000 });

    expect(response.status).toBe(200);
    expect(response.body.rule).toMatchObject({ isActive: false, amountCents: 160000 });
  });

  it('refuses to change the frequency', async () => {
    await agent.patch(`/api/recurring/${ruleId}`).send({ frequency: 'WEEKLY' }).expect(400);
  });

  it('returns 400 when the new end date is before the start date', async () => {
    await agent.patch(`/api/recurring/${ruleId}`).send({ endDate: '2025-12-31' }).expect(400);
  });

  it('deletes a rule but keeps the transactions it already created', async () => {
    await generateDueTransactions(user.id, parseDateOnly('2026-02-15'));

    await agent.delete(`/api/recurring/${ruleId}`).expect(204);

    const transaction = await prisma.transaction.findFirstOrThrow({ where: { userId: user.id } });
    expect(transaction.recurringRuleId).toBeNull();
  });

  it('returns 404 for another user on PATCH and DELETE', async () => {
    const other = await createLoggedInUser(app, 'Other');

    await other.agent.patch(`/api/recurring/${ruleId}`).send({ isActive: false }).expect(404);
    await other.agent.delete(`/api/recurring/${ruleId}`).expect(404);
  });
});

describe('generateDueTransactions', () => {
  it('creates every occurrence up to today and moves nextDueDate forward', async () => {
    const ruleId = await createRule(rentBody());

    const created = await generateDueTransactions(user.id, parseDateOnly('2026-04-15'));

    expect(created).toBe(3);
    expect(await generatedDates()).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
    const rule = await prisma.recurringRule.findUniqueOrThrow({ where: { id: ruleId } });
    expect(formatDateOnly(rule.nextDueDate)).toBe('2026-04-30');
  });

  it('creates nothing the second time (idempotent)', async () => {
    await createRule(rentBody());
    const today = parseDateOnly('2026-04-15');

    await generateDueTransactions(user.id, today);
    const secondRun = await generateDueTransactions(user.id, today);

    expect(secondRun).toBe(0);
    expect(await prisma.transaction.count()).toBe(3);
  });

  it('creates no duplicates when another request generated first (race condition)', async () => {
    const ruleId = await createRule(rentBody());
    const today = parseDateOnly('2026-04-15');

    // Request B reads the rule, then request A generates before B gets to write.
    const ruleAsReadByB = await prisma.recurringRule.findUniqueOrThrow({ where: { id: ruleId } });
    await generateDueTransactions(user.id, today);
    const createdByB = await generateForRule(ruleAsReadByB, today);

    expect(createdByB).toBe(0);
    expect(await prisma.transaction.count()).toBe(3);
  });

  it('stops at the end date', async () => {
    await createRule({ ...rentBody(), endDate: '2026-02-28' });

    await generateDueTransactions(user.id, parseDateOnly('2026-06-01'));

    expect(await generatedDates()).toEqual(['2026-01-31', '2026-02-28']);
  });

  it('skips paused rules and rules that start in the future', async () => {
    const pausedId = await createRule(rentBody());
    await agent.patch(`/api/recurring/${pausedId}`).send({ isActive: false }).expect(200);
    await createRule({ ...rentBody(), startDate: '2026-12-01' });

    const created = await generateDueTransactions(user.id, parseDateOnly('2026-04-15'));

    expect(created).toBe(0);
  });

  it('only touches the given user’s rules', async () => {
    await createRule(rentBody());
    const other = await createLoggedInUser(app, 'Other');

    const created = await generateDueTransactions(other.user.id, parseDateOnly('2026-04-15'));

    expect(created).toBe(0);
  });

  it('links each transaction to its rule and copies the rule’s details', async () => {
    const ruleId = await createRule(rentBody());

    await generateDueTransactions(user.id, parseDateOnly('2026-01-31'));

    const transaction = await prisma.transaction.findFirstOrThrow({ where: { userId: user.id } });
    expect(transaction).toMatchObject({
      recurringRuleId: ruleId,
      categoryId: housingId,
      type: 'EXPENSE',
      amountCents: 150000,
      description: 'Rent',
    });
  });
});

describe('POST /api/recurring/generate', () => {
  it('generates up to the real current date', async () => {
    // A weekly rule that started exactly 14 days ago is due 3 times: 14, 7 and 0 days ago.
    const twoWeeksAgo = formatDateOnly(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000));
    await createRule({ ...rentBody(), frequency: 'WEEKLY', startDate: twoWeeksAgo });

    const response = await agent.post('/api/recurring/generate');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ createdCount: 3 });
  });
});
