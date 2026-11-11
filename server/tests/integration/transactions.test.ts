// API tests for /api/transactions.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser, type Agent, type TestUser } from '../helpers/auth.js';
import { getCategoryId } from '../helpers/fixtures.js';

const app = createApp();

let agent: Agent;
let user: TestUser;
let groceriesId: number;
let salaryId: number;

beforeEach(async () => {
  await resetDatabase();
  ({ agent, user } = await createLoggedInUser(app));
  groceriesId = await getCategoryId(user.id, 'Groceries');
  salaryId = await getCategoryId(user.id, 'Salary');
});

afterAll(async () => {
  await prisma.$disconnect();
});

const validBody = () => ({
  categoryId: groceriesId,
  amountCents: 4599,
  date: '2026-11-03',
  description: 'Weekly shop',
});

// Collects one field from each item in a list response, for readable assertions.
function pluck(items: Record<string, unknown>[], field: string): unknown[] {
  const values = [];
  for (const item of items) {
    values.push(item[field]);
  }
  return values;
}

describe('POST /api/transactions', () => {
  it('creates a transaction that takes its type from the category', async () => {
    const response = await agent.post('/api/transactions').send(validBody());

    expect(response.status).toBe(201);
    expect(response.body.transaction).toMatchObject({
      type: 'EXPENSE',
      amountCents: 4599,
      date: '2026-11-03',
      description: 'Weekly shop',
      note: null,
      recurringRuleId: null,
      category: { id: groceriesId, name: 'Groceries' },
    });
  });

  it('returns 400 on categoryId when the category belongs to someone else', async () => {
    const other = await createLoggedInUser(app, 'Other');
    const othersCategoryId = await getCategoryId(other.user.id, 'Groceries');

    const response = await agent
      .post('/api/transactions')
      .send({ ...validBody(), categoryId: othersCategoryId });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].path).toBe('categoryId');
  });

  it.each([
    ['a fractional amount', { amountCents: 12.5 }, 'amountCents'],
    ['a negative amount', { amountCents: -100 }, 'amountCents'],
    ['an impossible date', { date: '2026-13-01' }, 'date'],
    ['an empty description', { description: '   ' }, 'description'],
  ])('returns 400 for %s', async (_label, change, path) => {
    const response = await agent.post('/api/transactions').send({ ...validBody(), ...change });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].path).toBe(path);
  });

  it('returns 401 when not logged in', async () => {
    await request(app).post('/api/transactions').send(validBody()).expect(401);
  });
});

describe('GET /api/transactions', () => {
  // 25 grocery expenses on Nov 1..25 costing 100, 200, ... 2500 cents, plus one salary.
  beforeEach(async () => {
    const rows = [];
    for (let day = 1; day <= 25; day++) {
      rows.push({
        userId: user.id,
        categoryId: groceriesId,
        type: 'EXPENSE' as const,
        amountCents: day * 100,
        date: new Date(Date.UTC(2026, 10, day)),
        description: `Shop ${day}`,
      });
    }
    rows.push({
      userId: user.id,
      categoryId: salaryId,
      type: 'INCOME' as const,
      amountCents: 500000,
      date: new Date(Date.UTC(2026, 9, 31)),
      description: 'October pay',
    });
    await prisma.transaction.createMany({ data: rows });
  });

  it('returns newest first, 20 per page, with pagination info', async () => {
    const response = await agent.get('/api/transactions');

    expect(response.status).toBe(200);
    expect(response.body.transactions).toHaveLength(20);
    expect(response.body.transactions[0].date).toBe('2026-11-25');
    expect(response.body.pagination).toEqual({ page: 1, limit: 20, total: 26, totalPages: 2 });
  });

  it('returns the requested page', async () => {
    const response = await agent.get('/api/transactions?page=3&limit=10');

    expect(response.body.transactions).toHaveLength(6);
    expect(response.body.pagination.totalPages).toBe(3);
  });

  it('filters by an inclusive date range', async () => {
    const response = await agent.get('/api/transactions?from=2026-11-10&to=2026-11-12');

    expect(pluck(response.body.transactions, 'date')).toEqual([
      '2026-11-12',
      '2026-11-11',
      '2026-11-10',
    ]);
  });

  it('filters by type and by category', async () => {
    const income = await agent.get('/api/transactions?type=INCOME');
    const groceries = await agent.get(`/api/transactions?categoryId=${groceriesId}&limit=100`);

    expect(pluck(income.body.transactions, 'description')).toEqual(['October pay']);
    expect(groceries.body.pagination.total).toBe(25);
  });

  it('sorts by amount', async () => {
    const response = await agent.get('/api/transactions?sort=amount_asc&limit=3');

    expect(pluck(response.body.transactions, 'amountCents')).toEqual([100, 200, 300]);
  });

  it.each([
    ['"from" after "to"', 'from=2026-11-20&to=2026-11-01'],
    ['a limit over 100', 'limit=101'],
    ['an unknown sort', 'sort=random'],
  ])('returns 400 for %s', async (_label, queryString) => {
    await agent.get(`/api/transactions?${queryString}`).expect(400);
  });

  it('never includes another user’s transactions', async () => {
    const other = await createLoggedInUser(app, 'Other');

    const response = await other.agent.get('/api/transactions');

    expect(response.body.transactions).toEqual([]);
    expect(response.body.pagination.total).toBe(0);
  });
});

describe('single transaction routes', () => {
  let transactionId: number;

  beforeEach(async () => {
    const response = await agent
      .post('/api/transactions')
      .send({ ...validBody(), note: 'with milk' });
    transactionId = response.body.transaction.id;
  });

  it('GET returns the transaction', async () => {
    const response = await agent.get(`/api/transactions/${transactionId}`);

    expect(response.status).toBe(200);
    expect(response.body.transaction.note).toBe('with milk');
  });

  it('PATCH updates only the fields sent', async () => {
    const response = await agent
      .patch(`/api/transactions/${transactionId}`)
      .send({ amountCents: 5000, note: null });

    expect(response.status).toBe(200);
    expect(response.body.transaction).toMatchObject({
      amountCents: 5000,
      note: null,
      description: 'Weekly shop',
    });
  });

  it('PATCH to an income category changes the type too', async () => {
    const response = await agent
      .patch(`/api/transactions/${transactionId}`)
      .send({ categoryId: salaryId });

    expect(response.body.transaction.type).toBe('INCOME');
  });

  it('DELETE removes it', async () => {
    await agent.delete(`/api/transactions/${transactionId}`).expect(204);
    await agent.get(`/api/transactions/${transactionId}`).expect(404);
  });

  it('returns 404 for another user on GET, PATCH and DELETE', async () => {
    const other = await createLoggedInUser(app, 'Other');
    const url = `/api/transactions/${transactionId}`;

    await other.agent.get(url).expect(404);
    await other.agent.patch(url).send({ amountCents: 1 }).expect(404);
    await other.agent.delete(url).expect(404);

    const unchanged = await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } });
    expect(unchanged.amountCents).toBe(4599);
  });
});
