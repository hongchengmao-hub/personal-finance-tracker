// One shared logger (pino) for the whole app.
//
// pino writes one JSON object per line, e.g.
//   {"level":30,"time":...,"reqId":"3f2a...","msg":"request completed","res":{"statusCode":200}}
// Log tools (like CloudWatch in M19) can search and filter those fields, which plain
// console.log text can't do. In development the output is pretty-printed instead.
import { pino } from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  // Silent in tests, so test output only shows test results.
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            singleLine: true,
            ignore: 'pid,hostname',
          },
        }
      : undefined,
});
