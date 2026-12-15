// API tests for M10 hardening: security headers, CORS, request ids, rate limits, docs.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { prisma } from '../../src/lib/prisma.js';
import { resetDatabase } from '../helpers/db.js';
import { createLoggedInUser } from '../helpers/auth.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('security headers (helmet)', () => {
  it('sets protective headers and hides the framework', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});

describe('CORS', () => {
  it('allows the frontend origin, with cookies', async () => {
    const response = await request(app).get('/health').set('Origin', env.CLIENT_ORIGIN);

    expect(response.headers['access-control-allow-origin']).toBe(env.CLIENT_ORIGIN);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('does not allow other origins', async () => {
    const response = await request(app).get('/health').set('Origin', 'https://evil.example');

    // The header always names our frontend. The browser sees it doesn't match the page
    // that made the request and hides the response from that page's JavaScript.
    expect(response.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });

  it('answers the browser’s preflight request', async () => {
    const response = await request(app)
      .options('/api/transactions')
      .set('Origin', env.CLIENT_ORIGIN)
      .set('Access-Control-Request-Method', 'PATCH');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-methods']).toContain('PATCH');
  });
});

describe('request ids', () => {
  it('gives every response an id', async () => {
    const response = await request(app).get('/health');

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reuses a safe incoming id and replaces an unsafe one', async () => {
    const safe = await request(app).get('/health').set('X-Request-Id', 'lb-12345');
    const unsafe = await request(app).get('/health').set('X-Request-Id', 'not <a> safe id');

    expect(safe.headers['x-request-id']).toBe('lb-12345');
    expect(unsafe.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('rate limiting', () => {
  it('blocks login after 10 failed attempts with a 429', async () => {
    const limitedApp = createApp({ rateLimiting: true });
    const attempt = () =>
      request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'wrong' });

    for (let i = 0; i < 10; i++) {
      await attempt().expect(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(blocked.headers['ratelimit']).toBeDefined();
  });

  it('does not count successful logins', async () => {
    const limitedApp = createApp({ rateLimiting: true });
    const { user } = await createLoggedInUser(limitedApp);

    for (let i = 0; i < 12; i++) {
      await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'test-password-1' })
        .expect(200);
    }
  });
});

describe('behind CloudFront (trust proxy)', () => {
  // CloudFront adds the visitor's IP as the last X-Forwarded-For entry.
  const failedLogin = (app: ReturnType<typeof createApp>, visitorIp: string) =>
    request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', visitorIp)
      .send({ email: 'nobody@example.com', password: 'wrong' });

  it('counts each visitor separately when the proxy is trusted', async () => {
    const proxiedApp = createApp({ rateLimiting: true, trustProxy: true });

    for (let i = 0; i < 10; i++) {
      await failedLogin(proxiedApp, '203.0.113.1').expect(401);
    }

    expect((await failedLogin(proxiedApp, '203.0.113.1')).status).toBe(429);
    // A different visitor still gets through.
    expect((await failedLogin(proxiedApp, '203.0.113.2')).status).toBe(401);
  });

  it('ignores X-Forwarded-For when the proxy is not trusted', async () => {
    const directApp = createApp({ rateLimiting: true, trustProxy: false });

    for (let i = 0; i < 10; i++) {
      await failedLogin(directApp, `203.0.113.${i}`).expect(401);
    }

    // Changing the header doesn't help: all 11 requests came from the same address.
    expect((await failedLogin(directApp, '203.0.113.99')).status).toBe(429);
  });
});

describe('API docs', () => {
  it('serves the OpenAPI document built from the Zod schemas', async () => {
    const response = await request(app).get('/api/docs/openapi.json');

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.0.3');

    const register = response.body.paths['/api/auth/register'].post;
    expect(register.security).toEqual([]);
    expect(register.requestBody.content['application/json'].schema.required).toEqual([
      'email',
      'password',
      'name',
    ]);

    const getTransaction = response.body.paths['/api/transactions/{id}'].get;
    expect(getTransaction.parameters[0]).toMatchObject({ name: 'id', in: 'path', required: true });
  });

  it('serves the Swagger UI page', async () => {
    const response = await request(app).get('/api/docs/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('swagger-ui');
  });

  it('documents only endpoints that really exist', async () => {
    const { agent } = await createLoggedInUser(app);
    const document = (await request(app).get('/api/docs/openapi.json')).body;

    for (const [path, operations] of Object.entries<Record<string, { security?: [] }>>(
      document.paths,
    )) {
      for (const [method, operation] of Object.entries(operations)) {
        // Fill URL parameters with an id that doesn't exist.
        const url = path.replace(/\{\w+\}/g, '999999');
        // Public endpoints are called without the cookie, so logout can't log the agent out.
        const client = operation.security ? request(app) : agent;
        const response = await (client as unknown as Record<string, (url: string) => request.Test>)[
          method
        ](url);

        // An unknown route gives "Route GET /x not found"; a known route never does.
        const message: string = response.body?.error?.message ?? '';
        expect(message.startsWith('Route '), `${method.toUpperCase()} ${path}`).toBe(false);
      }
    }
  });
});
