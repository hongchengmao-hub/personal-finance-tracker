// Zod schemas for /api/chat.
import { z } from 'zod';
import { amountCentsSchema } from './common.schemas.js';
import { createTransactionSchema } from './transaction.schemas.js';

// The server keeps no chat history: the client sends the conversation each time.
// Limits keep each request (and the tokens sent to the model) small.
export const MAX_CHAT_MESSAGES = 20;
export const MAX_MESSAGE_LENGTH = 2000;

const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1, 'Message is empty').max(MAX_MESSAGE_LENGTH),
});

export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(MAX_CHAT_MESSAGES, `Send at most ${MAX_CHAT_MESSAGES} messages`)
    .refine((messages) => messages[messages.length - 1]?.role === 'user', {
      message: 'The last message must be from the user',
    }),
});

// A change the assistant proposed. The chat reply returns it, the app shows it as a
// card with Confirm / Cancel, and Confirm sends it back to POST /api/chat/confirm.
// It is validated again there: the client could have changed it, so we trust nothing.
export const pendingActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ADD_TRANSACTION'),
    input: createTransactionSchema,
  }),
  z.object({
    type: z.literal('SET_BUDGET'),
    input: z.object({
      categoryId: z.number().int().positive(),
      monthlyLimitCents: amountCentsSchema,
    }),
  }),
]);

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type PendingAction = z.infer<typeof pendingActionSchema>;
