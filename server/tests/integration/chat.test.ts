// API tests for /api/chat, with a fake AI model (see helpers/fakeChatModel.ts).
import { ApiError, type FunctionResponse } from '@google/genai';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { ModelReply } from '../../src/ai/chatModel.js';
import { prisma } from '../../src/lib/prisma.js';
import { MAX_TOOL_ROUNDS } from '../../src/services/chat.service.js';
import { DAILY_MESSAGE_LIMIT } from '../../src/services/chatUsage.service.js';
import { todayUtc } from '../../src/utils/dates.js';
import { createLoggedInUser } from '../helpers/auth.js';
import { resetDatabase } from '../helpers/db.js';
import { FakeChatModel, textReply, toolCallReply } from '../helpers/fakeChatModel.js';
import { getCategoryId } from '../helpers/fixtures.js';

const ask = (text: string) => ({ messages: [{ role: 'user', text }] });

// A fresh app whose AI model plays back `replies`, plus a logged-in user.
async function setup(replies: (ModelReply | Error)[]) {
  const model = new FakeChatModel(replies);
  const app = createApp({ chatModel: model });
  const { agent, user } = await createLoggedInUser(app);
  return { model, app, agent, user };
}

// The tool result the app sent back to the model in request number `index`.
function toolResponse(model: FakeChatModel, index: number): FunctionResponse['response'] {
  const lastTurn = model.requests[index].contents.at(-1);
  return lastTurn?.parts?.[0]?.functionResponse?.response;
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('POST /api/chat', () => {
  it('returns 401 when not logged in', async () => {
    const app = createApp({ chatModel: new FakeChatModel([]) });

    await request(app).post('/api/chat').send(ask('Hi')).expect(401);
  });

  it('returns 400 when the last message is not from the user', async () => {
    const { agent, model } = await setup([]);

    const response = await agent
      .post('/api/chat')
      .send({ messages: [{ role: 'assistant', text: 'Hello' }] });

    expect(response.status).toBe(400);
    expect(model.requests).toHaveLength(0);
  });

  it('returns the model’s text reply and counts the message', async () => {
    const { agent, model } = await setup([textReply('The Budgets page sets monthly limits.')]);

    const response = await agent.post('/api/chat').send(ask('What are budgets?'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      reply: 'The Budgets page sets monthly limits.',
      pendingAction: null,
      remainingToday: DAILY_MESSAGE_LIMIT - 1,
    });
    // The user's text is sent as a "user" turn, with the system prompt and the tools.
    expect(model.requests[0].contents).toEqual([
      { role: 'user', parts: [{ text: 'What are budgets?' }] },
    ]);
    expect(model.requests[0].systemInstruction).toContain('Personal Finance Tracker');
    expect(model.requests[0].tools.length).toBeGreaterThan(0);
  });

  it('runs a read tool with the user’s own data and sends the result back in dollars', async () => {
    const month = new Date().toISOString().slice(0, 7);
    const { agent, model, user } = await setup([
      toolCallReply('get_month_summary', { month }),
      textReply('You spent $12.50 this month.'),
    ]);
    await agent.post('/api/transactions').send({
      categoryId: await getCategoryId(user.id, 'Groceries'),
      amountCents: 1250,
      date: `${month}-01`,
      description: 'Milk',
    });

    const response = await agent.post('/api/chat').send(ask('How much did I spend?'));

    expect(response.body.reply).toBe('You spent $12.50 this month.');
    expect(toolResponse(model, 1)).toMatchObject({ month, spending: 12.5, income: 0 });
  });

  it('only shows the model the logged-in user’s transactions', async () => {
    const { app, agent, model } = await setup([
      toolCallReply('list_transactions'),
      textReply('Done'),
    ]);
    const other = await createLoggedInUser(app, 'Other');
    await other.agent.post('/api/transactions').send({
      categoryId: await getCategoryId(other.user.id, 'Groceries'),
      amountCents: 999,
      date: '2026-11-01',
      description: 'Someone else’s secret',
    });

    await agent.post('/api/chat').send(ask('List my transactions'));

    expect(toolResponse(model, 1)).toEqual({ transactions: [], totalMatching: 0 });
  });

  it('turns propose_transaction into a pending action without saving anything', async () => {
    const { agent, model, user } = await setup([]);
    const diningId = await getCategoryId(user.id, 'Dining Out');
    model.queue(
      toolCallReply('propose_transaction', {
        categoryId: diningId,
        amount: 4.35,
        date: '2026-12-01',
        description: 'Coffee',
      }),
      textReply('Ready to add. Please confirm.'),
    );

    const response = await agent.post('/api/chat').send(ask('Add $4.35 coffee'));

    const summary = 'Add expense of $4.35 “Coffee” in Dining Out on 2026-12-01';
    expect(response.body.pendingAction).toEqual({
      type: 'ADD_TRANSACTION',
      // Dollars from the model become exact cents (4.35 * 100 is 434.999... in floats).
      input: { categoryId: diningId, amountCents: 435, date: '2026-12-01', description: 'Coffee' },
      summary,
    });
    expect(toolResponse(model, 1)).toEqual({ status: 'waiting_for_user_confirmation', summary });
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('won’t propose a change on another user’s category', async () => {
    const { app, agent, model } = await setup([]);
    const other = await createLoggedInUser(app, 'Other');
    const othersGroceries = await getCategoryId(other.user.id, 'Groceries');
    model.queue(
      toolCallReply('propose_budget', { categoryId: othersGroceries, monthlyLimit: 100 }),
      textReply('I couldn’t find that category.'),
    );

    const response = await agent.post('/api/chat').send(ask('Budget $100 for groceries'));

    expect(response.body.pendingAction).toBeNull();
    expect(toolResponse(model, 1)).toEqual({
      error: `No category with id ${othersGroceries}. Call list_categories to get the right id.`,
    });
  });

  it('rejects tool arguments that fail validation and proposes nothing', async () => {
    const { agent, model } = await setup([
      toolCallReply('propose_transaction', { categoryId: 1, amount: -50, description: 'x' }),
      textReply('That amount is not valid.'),
    ]);

    const response = await agent.post('/api/chat').send(ask('Add -50'));

    expect(response.body.pendingAction).toBeNull();
    expect(toolResponse(model, 1)).toEqual({ error: expect.stringContaining('Invalid arguments') });
  });

  it('answers an unknown tool with an error instead of crashing', async () => {
    const { agent, model } = await setup([
      toolCallReply('delete_everything'),
      textReply('I can’t do that.'),
    ]);

    const response = await agent.post('/api/chat').send(ask('Delete it all'));

    expect(response.status).toBe(200);
    expect(toolResponse(model, 1)).toEqual({ error: 'Unknown tool "delete_everything".' });
  });

  it('stops after the tool round limit', async () => {
    const replies: ModelReply[] = [];
    for (let i = 0; i < MAX_TOOL_ROUNDS; i += 1) {
      replies.push(toolCallReply('list_categories'));
    }
    const { agent, model } = await setup(replies);

    const response = await agent.post('/api/chat').send(ask('Loop forever'));

    expect(response.status).toBe(200);
    expect(response.body.reply).toContain('couldn’t finish');
    expect(model.requests).toHaveLength(MAX_TOOL_ROUNDS);
  });

  it('returns 429 DAILY_LIMIT_REACHED without calling the model once the cap is used', async () => {
    const { agent, model, user } = await setup([textReply('unused')]);
    await prisma.chatUsage.create({
      data: { userId: user.id, date: todayUtc(), messageCount: DAILY_MESSAGE_LIMIT },
    });

    const response = await agent.post('/api/chat').send(ask('One more?'));

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('DAILY_LIMIT_REACHED');
    expect(model.requests).toHaveLength(0);
  });

  it('gives the demo user a smaller cap', async () => {
    const { agent, user } = await setup([textReply('Hi')]);
    await prisma.user.update({ where: { id: user.id }, data: { isDemo: true } });

    const response = await agent.post('/api/chat').send(ask('Hi'));

    expect(response.body.remainingToday).toBe(4);
  });

  it('turns Gemini’s rate limit (429) into a friendly AI_BUSY error', async () => {
    const { agent } = await setup([new ApiError({ message: 'Quota exceeded', status: 429 })]);

    const response = await agent.post('/api/chat').send(ask('Hi'));

    expect(response.status).toBe(429);
    expect(response.body.error).toEqual({
      code: 'AI_BUSY',
      message: 'The assistant is busy right now. Please try again in a minute.',
    });
  });

  it('returns 502 without leaking details when the model call fails', async () => {
    const { agent } = await setup([new ApiError({ message: 'API key not valid', status: 400 })]);

    const response = await agent.post('/api/chat').send(ask('Hi'));

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
    expect(JSON.stringify(response.body)).not.toContain('API key');
  });
});

describe('POST /api/chat/confirm', () => {
  it('saves a confirmed transaction', async () => {
    const { agent, user } = await setup([]);
    const groceriesId = await getCategoryId(user.id, 'Groceries');

    const response = await agent.post('/api/chat/confirm').send({
      type: 'ADD_TRANSACTION',
      input: { categoryId: groceriesId, amountCents: 435, date: '2026-12-01', description: 'Milk' },
    });

    expect(response.status).toBe(201);
    expect(response.body.transaction).toMatchObject({ amountCents: 435, type: 'EXPENSE' });
    expect(await prisma.transaction.count({ where: { userId: user.id } })).toBe(1);
  });

  it('saves a confirmed budget', async () => {
    const { agent, user } = await setup([]);
    const groceriesId = await getCategoryId(user.id, 'Groceries');

    const response = await agent.post('/api/chat/confirm').send({
      type: 'SET_BUDGET',
      input: { categoryId: groceriesId, monthlyLimitCents: 40000 },
    });

    expect(response.status).toBe(201);
    expect(response.body.budget).toMatchObject({
      categoryId: groceriesId,
      monthlyLimitCents: 40000,
    });
  });

  it('applies the normal ownership rules, so a changed action can’t touch another user', async () => {
    const { app, agent } = await setup([]);
    const other = await createLoggedInUser(app, 'Other');
    const othersGroceries = await getCategoryId(other.user.id, 'Groceries');

    const response = await agent.post('/api/chat/confirm').send({
      type: 'ADD_TRANSACTION',
      input: {
        categoryId: othersGroceries,
        amountCents: 100,
        date: '2026-12-01',
        description: 'x',
      },
    });

    expect(response.status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('returns 400 for an unknown action type', async () => {
    const { agent } = await setup([]);

    await agent.post('/api/chat/confirm').send({ type: 'DELETE_ALL', input: {} }).expect(400);
  });
});
