// Loads environment variables and validates them once at startup.
// If something required is missing, the app fails fast with a clear message
// instead of crashing later in a random place.
import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  // Signs login tokens. Anyone who knows it can forge a token for any user,
  // so it must be long, random, and never committed.
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  // The frontend's address. CORS lets only this origin call the API from a browser.
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  // The AI assistant (M15). The key stays on the server: the browser never sees it.
  GEMINI_API_KEY: z
    .string()
    .min(1, 'GEMINI_API_KEY is required (create one at aistudio.google.com)'),
  // Model id, e.g. gemini-3.5-flash-lite. A setting, so switching models needs no code change.
  GEMINI_MODEL: z.string().min(1, 'GEMINI_MODEL is required, e.g. gemini-3.5-flash-lite'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
