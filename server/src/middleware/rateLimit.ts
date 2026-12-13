// Rate limiting: caps how many requests one IP address can make in a time window.
// It slows down password guessing and stops one client from overloading the API.
//
// Counts are kept in memory, which is fine for a single server. With several
// servers behind a load balancer, each would count separately; a shared store
// (e.g. Redis) would fix that.
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

function createRateLimiter(limit: number, options: { skipSuccessfulRequests?: boolean } = {}) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES_MS,
    limit,
    skipSuccessfulRequests: options.skipSuccessfulRequests ?? false,
    // Send the standard RateLimit header so clients know when they can retry.
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Hand off to our error handler, so a 429 has the same JSON shape as other errors.
    handler: (_req, _res, next) => {
      next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many requests, please try again later'));
    },
  });
}

// For the whole API: generous, since one dashboard load makes several requests.
export function createApiRateLimiter() {
  return createRateLimiter(600);
}

// For login and register: strict, and only failed attempts count. A user who logs in
// fine is never blocked, but an attacker guessing passwords is stopped after 10 misses.
export function createAuthRateLimiter() {
  return createRateLimiter(10, { skipSuccessfulRequests: true });
}

// For "Try demo": every request counts, because each one rebuilds the demo account's
// data. 10 in 15 minutes is plenty for a person and stops a script from hammering it.
export function createDemoRateLimiter() {
  return createRateLimiter(10);
}
