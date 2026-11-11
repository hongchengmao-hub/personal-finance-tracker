// API tests for /api/categories.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { DEFAULT_CATEGORIES } from '../../src/constants/defaultCategories.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser, type Agent, type TestUser } from '../helpers/auth.js';

const app = createApp();

let agent: Agent;
let user: TestUser;

beforeEach(async () => {
  await resetDatabase();
  ({ agent, user } = await createLoggedInUser(app));
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function createCategory(body: object) {
  return agent.post('/api/categories').send(body);
}

describe('GET /api/categories', () => {
  it('gives a new user a copy of every default category', async () => {
    const response = await agent.get('/api/categories');

    expect(response.status).toBe(200);
    expect(response.body.categories).toHaveLength(DEFAULT_CATEGORIES.length);
    expect(response.body.categories[0]).toEqual({
      id: expect.any(Number),
      name: expect.any(String),
      type: 'EXPENSE',
      color: expect.stringMatching(/^#/),
    });
  });

  it('filters by type', async () => {
    const response = await agent.get('/api/categories?type=INCOME');

    expect(response.status).toBe(200);
    for (const category of response.body.categories) {
      expect(category.type).toBe('INCOME');
    }
    expect(response.body.categories).toHaveLength(4);
  });

  it('returns 400 for an unknown type', async () => {
    await agent.get('/api/categories?type=SAVINGS').expect(400);
  });

  it('only shows the logged-in user’s categories', async () => {
    const created = await createCategory({ name: 'Pets', type: 'EXPENSE', color: '#AA5500' });
    expect(created.status).toBe(201);
    const other = await createLoggedInUser(app, 'Other');

    const response = await other.agent.get('/api/categories');

    const names = [];
    for (const category of response.body.categories) {
      names.push(category.name);
    }
    expect(names).not.toContain('Pets');
  });

  it('returns 401 when not logged in', async () => {
    await request(app).get('/api/categories').expect(401);
  });
});

describe('POST /api/categories', () => {
  it('creates a category', async () => {
    const response = await createCategory({ name: ' Pets ', type: 'EXPENSE', color: '#AA5500' });

    expect(response.status).toBe(201);
    expect(response.body.category).toMatchObject({ name: 'Pets', type: 'EXPENSE' });

    const saved = await prisma.category.findUniqueOrThrow({
      where: { id: response.body.category.id },
    });
    expect(saved.userId).toBe(user.id);
  });

  it('returns 409 for a duplicate name of the same type', async () => {
    const response = await createCategory({ name: 'Groceries', type: 'EXPENSE', color: '#000000' });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe('You already have a category with this name');
  });

  it('allows the same name for the other type', async () => {
    const response = await createCategory({ name: 'Groceries', type: 'INCOME', color: '#000000' });

    expect(response.status).toBe(201);
  });

  it('returns 400 for an invalid color', async () => {
    const response = await createCategory({ name: 'Pets', type: 'EXPENSE', color: 'red' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].path).toBe('color');
  });
});

describe('PATCH /api/categories/:id', () => {
  let categoryId: number;

  beforeEach(async () => {
    const response = await createCategory({ name: 'Pets', type: 'EXPENSE', color: '#AA5500' });
    categoryId = response.body.category.id;
  });

  it('renames a category', async () => {
    const response = await agent.patch(`/api/categories/${categoryId}`).send({ name: 'Dog' });

    expect(response.status).toBe(200);
    expect(response.body.category).toMatchObject({ name: 'Dog', color: '#AA5500' });
  });

  it('refuses to change the type', async () => {
    const response = await agent.patch(`/api/categories/${categoryId}`).send({ type: 'INCOME' });

    expect(response.status).toBe(400);
  });

  it('returns 400 for an empty update', async () => {
    await agent.patch(`/api/categories/${categoryId}`).send({}).expect(400);
  });

  it('returns 409 when renaming to an existing name', async () => {
    await agent.patch(`/api/categories/${categoryId}`).send({ name: 'Groceries' }).expect(409);
  });

  it('returns 404 for another user’s category', async () => {
    const other = await createLoggedInUser(app, 'Other');

    const response = await other.agent
      .patch(`/api/categories/${categoryId}`)
      .send({ name: 'Hacked' });

    expect(response.status).toBe(404);
    const unchanged = await prisma.category.findUniqueOrThrow({ where: { id: categoryId } });
    expect(unchanged.name).toBe('Pets');
  });

  it('returns 400 for a non-numeric id', async () => {
    await agent.patch('/api/categories/abc').send({ name: 'Dog' }).expect(400);
  });
});

describe('DELETE /api/categories/:id', () => {
  let categoryId: number;

  beforeEach(async () => {
    const response = await createCategory({ name: 'Pets', type: 'EXPENSE', color: '#AA5500' });
    categoryId = response.body.category.id;
  });

  it('deletes an unused category', async () => {
    await agent.delete(`/api/categories/${categoryId}`).expect(204);

    expect(await prisma.category.findUnique({ where: { id: categoryId } })).toBeNull();
  });

  it('returns 409 when the category has transactions, and keeps it', async () => {
    await prisma.transaction.create({
      data: {
        userId: user.id,
        categoryId,
        type: 'EXPENSE',
        amountCents: 2500,
        date: new Date('2026-11-01'),
        description: 'Dog food',
      },
    });

    const response = await agent.delete(`/api/categories/${categoryId}`);

    expect(response.status).toBe(409);
    expect(await prisma.category.findUnique({ where: { id: categoryId } })).not.toBeNull();
  });

  it('returns 404 for another user’s category', async () => {
    const other = await createLoggedInUser(app, 'Other');

    await other.agent.delete(`/api/categories/${categoryId}`).expect(404);
    expect(await prisma.category.findUnique({ where: { id: categoryId } })).not.toBeNull();
  });

  it('returns 404 for a category that does not exist', async () => {
    await agent.delete('/api/categories/999999').expect(404);
  });
});
