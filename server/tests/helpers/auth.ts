// Test helper: registers a new user and returns a Supertest "agent" that keeps
// the login cookie between requests, like a browser does.
import request from 'supertest';
import type { Express } from 'express';

export type Agent = ReturnType<typeof request.agent>;

export type TestUser = { id: number; email: string; name: string };

// Gives every user in a test file a unique email.
let userCount = 0;

export async function createLoggedInUser(
  app: Express,
  name = 'Test User',
): Promise<{ agent: Agent; user: TestUser }> {
  userCount += 1;
  const agent = request.agent(app);

  const response = await agent.post('/api/auth/register').send({
    email: `user${userCount}@example.com`,
    password: 'test-password-1',
    name,
  });
  if (response.status !== 201) {
    throw new Error(`Test setup failed: register returned ${response.status}`);
  }

  return { agent, user: response.body.user as TestUser };
}
