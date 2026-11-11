// Logs one line per request (method, URL, status, time taken) and gives every
// request an id.
//
// The id is sent back in the X-Request-Id header and included in every log line for
// that request. When a user reports an error, that id finds exactly the right logs.
import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { logger } from '../lib/logger.js';

export const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    // Reuse an id from a load balancer or the frontend, if it looks safe to log.
    const incoming = req.headers['x-request-id'];
    const id =
      typeof incoming === 'string' && /^[\w-]{1,64}$/.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customLogLevel: (_req, res, error) => {
    if (error || res.statusCode >= 500) {
      return 'error';
    }
    if (res.statusCode >= 400) {
      return 'warn';
    }
    return 'info';
  },
  // Log only what is useful. In particular, never log headers: the Cookie header holds
  // the login token, and anyone who can read the logs could use it to log in as the user.
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});
