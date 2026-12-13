// Daily cap on AI assistant messages, counted in the chat_usage table
// (one row per user per day).
//
// The Gemini free tier allows only a limited number of requests per day for the whole
// project, so a per-user cap stops one person (or a script) from using it all up.
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { todayUtc } from '../utils/dates.js';

export const DAILY_MESSAGE_LIMIT = 20;
// The demo account is shared by every visitor, so it gets less.
export const DEMO_DAILY_MESSAGE_LIMIT = 5;

// Counts one message and returns how many are left today. Throws 429 when over the cap.
export async function countMessage(userId: number): Promise<number> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { isDemo: true },
  });
  const limit = user.isDemo ? DEMO_DAILY_MESSAGE_LIMIT : DAILY_MESSAGE_LIMIT;

  // Count first, check after, in one atomic statement ("increment" runs in the
  // database). Two requests at the same moment can't both read 19 and both get in.
  const usage = await prisma.chatUsage.upsert({
    where: { userId_date: { userId, date: todayUtc() } },
    create: { userId, date: todayUtc(), messageCount: 1 },
    update: { messageCount: { increment: 1 } },
  });

  if (usage.messageCount > limit) {
    throw new AppError(
      429,
      'DAILY_LIMIT_REACHED',
      `You’ve used all ${limit} assistant messages for today. Try again tomorrow.`,
    );
  }
  return limit - usage.messageCount;
}
