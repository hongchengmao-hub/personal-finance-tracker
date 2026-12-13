// Tests for "Try demo" (POST /api/auth/demo): log in to the shared demo account,
// reset to a fresh copy of its 12 months of data every time.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { DEMO_USER } from '../../src/demo/demoData.js';
import { generateDueTransactions } from '../../src/services/recurring.service.js';
import { formatDateOnly, todayUtc } from '../../src/utils/dates.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser } from '../helpers/auth.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

// Starts the demo with a browser-like agent that keeps the login cookie.
async function startDemo() {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/demo');
  expect(response.status).toBe(200);
  return { agent, user: response.body.user as { id: number; isDemo: boolean } };
}

// What the demo account holds right now, to compare one reset with another.
async function countDemoData(userId: number) {
  return {
    transactions: await prisma.transaction.count({ where: { userId } }),
    categories: await prisma.category.count({ where: { userId } }),
    budgets: await prisma.budget.count({ where: { userId } }),
    recurringRules: await prisma.recurringRule.count({ where: { userId } }),
  };
}

describe('POST /api/auth/demo', () => {
  it('logs the visitor in to the demo account', async () => {
    const { agent, user } = await startDemo();

    expect(user).toMatchObject({ email: DEMO_USER.email, isDemo: true });
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.id).toBe(user.id);
  });

  it('fills the account with 12 months of data up to today', async () => {
    const { user } = await startDemo();

    const counts = await countDemoData(user.id);
    expect(counts.transactions).toBeGreaterThan(300);
    expect(counts.budgets).toBe(5);
    expect(counts.recurringRules).toBe(8);

    const transactions = await prisma.transaction.findMany({ where: { userId: user.id } });
    const months = new Set<string>();
    let latest = transactions[0].date;
    for (const transaction of transactions) {
      months.add(formatDateOnly(transaction.date).slice(0, 7));
      if (transaction.date > latest) {
        latest = transaction.date;
      }
    }
    expect(months.size).toBe(12);
    expect(latest <= todayUtc()).toBe(true);
  });

  it('has no recurring transactions left to generate', async () => {
    const { user } = await startDemo();

    // The rules' past occurrences are already saved, so loading the app adds nothing.
    expect(await generateDueTransactions(user.id)).toBe(0);
  });

  it('undoes the last visitor’s changes', async () => {
    const first = await startDemo();
    const freshCounts = await countDemoData(first.user.id);

    // The first visitor deletes a budget through the API and all their income.
    const budget = await prisma.budget.findFirstOrThrow({ where: { userId: first.user.id } });
    await first.agent.delete(`/api/budgets/${budget.categoryId}`).expect(204);
    await prisma.transaction.deleteMany({ where: { userId: first.user.id, type: 'INCOME' } });

    const second = await startDemo();

    expect(second.user.id).toBe(first.user.id);
    expect(await countDemoData(second.user.id)).toEqual(freshCounts);
  });

  it('leaves other users’ data alone', async () => {
    const { user: realUser } = await createLoggedInUser(app);
    const realCounts = await countDemoData(realUser.id);

    await startDemo();

    expect(await countDemoData(realUser.id)).toEqual(realCounts);
  });

  it('keeps the demo’s AI usage for today, so the daily cap still holds', async () => {
    const { user } = await startDemo();
    await prisma.chatUsage.create({
      data: { userId: user.id, date: todayUtc(), messageCount: 5 },
    });

    await startDemo();

    const usage = await prisma.chatUsage.findFirstOrThrow({ where: { userId: user.id } });
    expect(usage.messageCount).toBe(5);
  });

  it('handles two visitors at the same moment without doubling the data', async () => {
    const { user } = await startDemo();
    const freshCounts = await countDemoData(user.id);

    const responses = await Promise.all([
      request(app).post('/api/auth/demo'),
      request(app).post('/api/auth/demo'),
    ]);

    expect(responses[0].status).toBe(200);
    expect(responses[1].status).toBe(200);
    expect(await countDemoData(user.id)).toEqual(freshCounts);
  });

  it('is rate limited, since each request rebuilds the data', async () => {
    const limitedApp = createApp({ rateLimiting: true });

    for (let i = 0; i < 10; i++) {
      await request(limitedApp).post('/api/auth/demo').expect(200);
    }
    const blocked = await request(limitedApp).post('/api/auth/demo');

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
  }, 30_000);
});
