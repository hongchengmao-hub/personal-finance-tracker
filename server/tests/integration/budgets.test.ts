// API tests for /api/budgets.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser, type Agent, type TestUser } from '../helpers/auth.js';
import { getCategoryId } from '../helpers/fixtures.js';

const app = createApp();

let agent: Agent;
let user: TestUser;
let groceriesId: number;
let diningId: number;

beforeEach(async () => {
  await resetDatabase();
  ({ agent, user } = await createLoggedInUser(app));
  groceriesId = await getCategoryId(user.id, 'Groceries');
  diningId = await getCategoryId(user.id, 'Dining Out');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('PUT /api/budgets/:categoryId', () => {
  it('creates a budget, and a second PUT updates the same one', async () => {
    const first = await agent.put(`/api/budgets/${groceriesId}`).send({ monthlyLimitCents: 50000 });
    const second = await agent
      .put(`/api/budgets/${groceriesId}`)
      .send({ monthlyLimitCents: 60000 });

    expect(first.status).toBe(200);
    expect(second.body.budget).toMatchObject({
      categoryId: groceriesId,
      monthlyLimitCents: 60000,
      category: { name: 'Groceries' },
    });
    expect(await prisma.budget.count()).toBe(1);
  });

  it('returns 400 for an income category', async () => {
    const salaryId = await getCategoryId(user.id, 'Salary');

    const response = await agent.put(`/api/budgets/${salaryId}`).send({ monthlyLimitCents: 100 });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Budgets can only be set on expense categories');
  });

  it('returns 404 for another user’s category', async () => {
    const other = await createLoggedInUser(app, 'Other');

    await other.agent
      .put(`/api/budgets/${groceriesId}`)
      .send({ monthlyLimitCents: 100 })
      .expect(404);
  });

  it('returns 400 for a limit that is not positive whole cents', async () => {
    await agent.put(`/api/budgets/${groceriesId}`).send({ monthlyLimitCents: 0 }).expect(400);
    await agent.put(`/api/budgets/${groceriesId}`).send({ monthlyLimitCents: 9.99 }).expect(400);
  });
});

describe('GET and DELETE /api/budgets', () => {
  beforeEach(async () => {
    await agent.put(`/api/budgets/${groceriesId}`).send({ monthlyLimitCents: 50000 }).expect(200);
  });

  it('lists the user’s budgets', async () => {
    const response = await agent.get('/api/budgets');

    expect(response.status).toBe(200);
    expect(response.body.budgets).toHaveLength(1);
  });

  it('deletes a budget', async () => {
    await agent.delete(`/api/budgets/${groceriesId}`).expect(204);

    expect(await prisma.budget.count()).toBe(0);
  });

  it('returns 404 when the category has no budget', async () => {
    await agent.delete(`/api/budgets/${diningId}`).expect(404);
  });

  it('returns 404 when another user tries to delete it', async () => {
    const other = await createLoggedInUser(app, 'Other');

    await other.agent.delete(`/api/budgets/${groceriesId}`).expect(404);
    expect(await prisma.budget.count()).toBe(1);
  });
});

describe('GET /api/budgets/status', () => {
  beforeEach(async () => {
    await agent.put(`/api/budgets/${groceriesId}`).send({ monthlyLimitCents: 50000 }).expect(200);
    await agent.put(`/api/budgets/${diningId}`).send({ monthlyLimitCents: 10000 }).expect(200);
    const salaryId = await getCategoryId(user.id, 'Salary');

    // Only the first three count toward November's spending.
    const transactions = [
      { categoryId: groceriesId, amountCents: 20000, date: '2026-11-01' },
      { categoryId: groceriesId, amountCents: 15000, date: '2026-11-30' },
      { categoryId: diningId, amountCents: 12000, date: '2026-11-15' },
      { categoryId: groceriesId, amountCents: 99999, date: '2026-10-31' }, // October
      { categoryId: groceriesId, amountCents: 99999, date: '2026-12-01' }, // December
      { categoryId: salaryId, amountCents: 99999, date: '2026-11-10' }, // income
    ];
    for (const transaction of transactions) {
      await agent
        .post('/api/transactions')
        .send({ ...transaction, description: 'test' })
        .expect(201);
    }
  });

  it('compares each budget with that month’s spending', async () => {
    const response = await agent.get('/api/budgets/status?month=2026-11');

    expect(response.status).toBe(200);
    expect(response.body.month).toBe('2026-11');

    const dining = response.body.budgets[0];
    const groceries = response.body.budgets[1];
    expect(dining).toMatchObject({
      spentCents: 12000,
      remainingCents: -2000,
      percentUsed: 120,
      isOverBudget: true,
    });
    expect(groceries).toMatchObject({
      spentCents: 35000,
      remainingCents: 15000,
      percentUsed: 70,
      isOverBudget: false,
    });
  });

  it('shows zero spending for a month with no transactions', async () => {
    const response = await agent.get('/api/budgets/status?month=2026-06');

    for (const budget of response.body.budgets) {
      expect(budget.spentCents).toBe(0);
    }
  });

  it('defaults to the current month', async () => {
    const response = await agent.get('/api/budgets/status');

    expect(response.body.month).toBe(new Date().toISOString().slice(0, 7));
  });

  it('returns 400 for a badly formatted month', async () => {
    await agent.get('/api/budgets/status?month=2026-13').expect(400);
    await agent.get('/api/budgets/status?month=November').expect(400);
  });
});
