// Builds and configures the Express app, but does NOT start listening.
// Keeping this separate from server.ts lets tests import the app directly.
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { categoryRouter } from './routes/category.routes.js';
import { transactionRouter } from './routes/transaction.routes.js';
import { budgetRouter } from './routes/budget.routes.js';
import { recurringRouter } from './routes/recurring.routes.js';
import { insightRouter } from './routes/insight.routes.js';
import { createChatRouter } from './routes/chat.routes.js';
import { createGeminiModel, type ChatModel } from './ai/chatModel.js';
import { docsRouter } from './routes/docs.routes.js';
import { requestLogger } from './middleware/requestLogger.js';
import {
  createApiRateLimiter,
  createAuthRateLimiter,
  createDemoRateLimiter,
} from './middleware/rateLimit.js';
import { notFoundHandler } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export type AppOptions = {
  // Off in tests by default: the test suites log in far more than 10 times from one IP.
  // The rate limit tests turn it back on.
  rateLimiting?: boolean;
  // The AI model behind /api/chat. Tests pass a fake so they never call Google.
  chatModel?: ChatModel;
  // Read the visitor's IP from X-Forwarded-For (see below). On in production.
  trustProxy?: boolean;
};

export function createApp({
  rateLimiting = env.NODE_ENV !== 'test',
  chatModel = createGeminiModel(env.GEMINI_API_KEY, env.GEMINI_MODEL),
  trustProxy = env.NODE_ENV === 'production',
}: AppOptions = {}) {
  const app = express();

  // In production every request comes through CloudFront, so the address Express sees
  // is CloudFront's, and the rate limits would count all visitors as one. "Trust one
  // proxy" makes req.ip the visitor's address, which CloudFront adds as the last entry
  // of X-Forwarded-For. Only safe because the server accepts traffic from CloudFront
  // alone; anywhere else a client could fake that header to dodge the limits.
  if (trustProxy) {
    app.set('trust proxy', 1);
  }

  // First, so every request gets an id and a log line, even ones rejected below.
  app.use(requestLogger);

  // Security headers. For example, they tell the browser not to show our pages inside
  // a frame on another site (clickjacking), not to guess content types, and to only
  // run scripts from our own origin (Content-Security-Policy).
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // "Upgrade every request to HTTPS" is right in production, but local dev runs
          // on plain http, where it can stop the Swagger UI page from loading.
          upgradeInsecureRequests: env.NODE_ENV === 'production' ? [] : null,
        },
      },
    }),
  );

  // CORS: by default a browser won't let JavaScript on another site read our API's
  // responses. This allows our frontend only; `credentials` lets it send the login cookie.
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));

  // Before body parsing, so blocked requests are turned away as cheaply as possible.
  // The limiters are created per app, so each app instance keeps its own counts.
  if (rateLimiting) {
    app.use('/api', createApiRateLimiter());
    app.use(['/api/auth/login', '/api/auth/register'], createAuthRateLimiter());
    app.use('/api/auth/demo', createDemoRateLimiter());
  }

  // Parse JSON request bodies (limit protects against huge payloads).
  app.use(express.json({ limit: '100kb' }));
  // Parse the Cookie header into req.cookies (the login token lives there).
  app.use(cookieParser());

  app.use('/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/categories', categoryRouter);
  app.use('/api/transactions', transactionRouter);
  app.use('/api/budgets', budgetRouter);
  app.use('/api/recurring', recurringRouter);
  app.use('/api/insights', insightRouter);
  app.use('/api/chat', createChatRouter(chatModel));
  app.use('/api/docs', docsRouter);

  // Order matters: these two must come after every route.
  // 1. No route matched -> 404.
  app.use(notFoundHandler);
  // 2. Anything that threw (including the 404 above) -> one consistent JSON error.
  app.use(errorHandler);

  return app;
}
