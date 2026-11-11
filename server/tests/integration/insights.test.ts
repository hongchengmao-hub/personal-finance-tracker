// API tests for /api/insights, checked against a small dataset whose answers
// can be worked out by hand.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import type { Frequency, TransactionType } from '../../src/generated/prisma/enums.js';
import { parseDateOnly } from '../../src/utils/dates.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser, type Agent, type TestUser } from '../helpers/auth.js';
import { getCategoryId } from '../helpers/fixtures.js';

const app = createApp();

let agent: Agent;
let user: TestUser;

async function addTransaction(
  owner: TestUser,
  categoryName: string,
  type: TransactionType,
  amountCents: number,
  date: string,
) {
  await prisma.transaction.create({
    data: {
      userId: owner.id,
      categoryId: await getCategoryId(owner.id, categoryName),
      type,
      amountCents,
      date: parseDateOnly(date),
      description: categoryName,
    },
  });
}

async function addRule(
  categoryName: string,
  type: TransactionType,
  amountCents: number,
  frequency: Frequency,
  isActive = true,
) {
  await prisma.recurringRule.create({
    data: {
      userId: user.id,
      categoryId: await getCategoryId(user.id, categoryName),
      type,
      amountCents,
      frequency,
      description: categoryName,
      startDate: parseDateOnly('2026-01-01'),
      nextDueDate: parseDateOnly('2027-01-01'),
      isActive,
    },
  });
}

beforeEach(async () => {
  await resetDatabase();
  ({ agent, user } = await createLoggedInUser(app));

  // October: income 4,000.00, expenses 1,800.00
  await addTransaction(user, 'Salary', 'INCOME', 400000, '2026-10-01');
  await addTransaction(user, 'Housing', 'EXPENSE', 150000, '2026-10-01');
  await addTransaction(user, 'Groceries', 'EXPENSE', 30000, '2026-10-05');

  // November: income 6,000.00, expenses 2,400.00
  await addTransaction(user, 'Salary', 'INCOME', 500000, '2026-11-01');
  await addTransaction(user, 'Freelance', 'INCOME', 100000, '2026-11-20');
  await addTransaction(user, 'Housing', 'EXPENSE', 150000, '2026-11-01');
  await addTransaction(user, 'Groceries', 'EXPENSE', 40000, '2026-11-03');
  await addTransaction(user, 'Groceries', 'EXPENSE', 20000, '2026-11-30');
  await addTransaction(user, 'Dining Out', 'EXPENSE', 30000, '2026-11-15');

  // December: one expense, to check month boundaries.
  await addTransaction(user, 'Groceries', 'EXPENSE', 99999, '2026-12-01');

  // Another user's November spending must never appear in the results.
  const other = await createLoggedInUser(app, 'Other');
  await addTransaction(other.user, 'Housing', 'EXPENSE', 777777, '2026-11-10');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('GET /api/insights/summary', () => {
  it('totals the month and compares it with the previous month', async () => {
    const response = await agent.get('/api/insights/summary?month=2026-11');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      month: '2026-11',
      incomeCents: 600000,
      expenseCents: 240000,
      netCashFlowCents: 360000,
      // (6000 - 2400) / 6000 = 60%
      savingsRatePercent: 60,
      previousMonth: { month: '2026-10', incomeCents: 400000, expenseCents: 180000 },
      // (2400 - 1800) / 1800 = 33.33...%
      expenseChangePercent: 33.3,
    });
  });

  it('returns zeros and nulls for a month with no data', async () => {
    const response = await agent.get('/api/insights/summary?month=2026-06');

    expect(response.body).toMatchObject({
      incomeCents: 0,
      expenseCents: 0,
      savingsRatePercent: null,
      expenseChangePercent: null,
    });
  });

  it('converts active recurring rules to monthly amounts', async () => {
    await addRule('Housing', 'EXPENSE', 150000, 'MONTHLY');
    await addRule('Subscriptions', 'EXPENSE', 10000, 'WEEKLY'); // 10000 x 52 / 12 = 43333.3
    await addRule('Health', 'EXPENSE', 120000, 'YEARLY'); // 120000 / 12 = 10000
    await addRule('Entertainment', 'EXPENSE', 99999, 'MONTHLY', false); // paused
    await addRule('Salary', 'INCOME', 500000, 'MONTHLY');

    const response = await agent.get('/api/insights/summary?month=2026-11');

    expect(response.body.recurringMonthly).toEqual({
      incomeCents: 500000,
      expenseCents: 150000 + 43333 + 10000,
    });
  });

  it('returns 400 for a bad month', async () => {
    await agent.get('/api/insights/summary?month=2026-1').expect(400);
  });
});

describe('GET /api/insights/by-category', () => {
  it('returns spending per category with each share of the total', async () => {
    const response = await agent.get('/api/insights/by-category?month=2026-11');

    expect(response.status).toBe(200);
    expect(response.body.type).toBe('EXPENSE');
    expect(response.body.categories).toEqual([
      {
        categoryId: expect.any(Number),
        name: 'Housing',
        color: expect.any(String),
        totalCents: 150000,
        percent: 62.5,
      },
      {
        categoryId: expect.any(Number),
        name: 'Groceries',
        color: expect.any(String),
        totalCents: 60000,
        percent: 25,
      },
      {
        categoryId: expect.any(Number),
        name: 'Dining Out',
        color: expect.any(String),
        totalCents: 30000,
        percent: 12.5,
      },
    ]);
  });

  it('can break down income instead', async () => {
    const response = await agent.get('/api/insights/by-category?month=2026-11&type=INCOME');

    const names = [];
    for (const category of response.body.categories) {
      names.push(`${category.name} ${category.percent}`);
    }
    expect(names).toEqual(['Salary 83.3', 'Freelance 16.7']);
  });

  it('returns an empty list for a month with no data', async () => {
    const response = await agent.get('/api/insights/by-category?month=2026-06');

    expect(response.body.categories).toEqual([]);
  });
});

describe('GET /api/insights/trend', () => {
  it('returns one row per month, oldest first', async () => {
    const response = await agent.get('/api/insights/trend?months=3&endMonth=2026-12');

    expect(response.status).toBe(200);
    expect(response.body.months).toEqual([
      { month: '2026-10', incomeCents: 400000, expenseCents: 180000, netCents: 220000 },
      { month: '2026-11', incomeCents: 600000, expenseCents: 240000, netCents: 360000 },
      { month: '2026-12', incomeCents: 0, expenseCents: 99999, netCents: -99999 },
    ]);
  });

  it('fills months without transactions with zeros', async () => {
    const response = await agent.get('/api/insights/trend?endMonth=2026-12');

    expect(response.body.months).toHaveLength(12);
    expect(response.body.months[0]).toEqual({
      month: '2026-01',
      incomeCents: 0,
      expenseCents: 0,
      netCents: 0,
    });
  });

  it('returns 400 for more than 24 months', async () => {
    await agent.get('/api/insights/trend?months=25').expect(400);
  });
});
