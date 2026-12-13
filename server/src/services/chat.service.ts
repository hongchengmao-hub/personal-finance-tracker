// The AI assistant's business logic: one chat turn, and confirming a proposed change.
//
// One chat turn is a small loop:
//   1. Send the conversation and the tool list to the model.
//   2. If it answers in text, we're done.
//   3. If it asks for tools, run them (as this user), add the results to the
//      conversation, and go back to 1. The model then answers using real numbers.
import { ApiError, type Content, type Part } from '@google/genai';
import type { ChatModel } from '../ai/chatModel.js';
import { buildSystemPrompt } from '../ai/prompts.js';
import { AI_TOOLS, findTool, toFunctionDeclarations, type ToolResult } from '../ai/tools.js';
import { logger } from '../lib/logger.js';
import type { ChatMessage, PendingAction } from '../schemas/chat.schemas.js';
import { AppError } from '../utils/AppError.js';
import { formatDateOnly, todayUtc } from '../utils/dates.js';
import { setBudget, type BudgetResponse } from './budget.service.js';
import { countMessage } from './chatUsage.service.js';
import { createTransaction, type TransactionResponse } from './transaction.service.js';

// Stops a confused model from calling tools forever (each round is one paid/limited call).
export const MAX_TOOL_ROUNDS = 5;

const TOOL_DECLARATIONS = toFunctionDeclarations(AI_TOOLS);

export type ChatReply = {
  reply: string;
  // At most one proposed change per reply, shown as a confirmation card.
  pendingAction: ToolResult['pendingAction'] | null;
  remainingToday: number;
};

export async function sendMessage(
  model: ChatModel,
  userId: number,
  messages: ChatMessage[],
): Promise<ChatReply> {
  // Before calling the model, so going over the cap costs nothing.
  const remainingToday = await countMessage(userId);

  const contents = toContents(messages);
  const systemInstruction = buildSystemPrompt(formatDateOnly(todayUtc()));
  let pendingAction: ChatReply['pendingAction'] = null;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const reply = await callModel(model, { systemInstruction, contents, tools: TOOL_DECLARATIONS });
    contents.push(reply.content);

    if (reply.functionCalls.length === 0) {
      return {
        reply: reply.text || pendingAction?.summary || 'Sorry, I don’t have an answer for that.',
        pendingAction,
        remainingToday,
      };
    }

    // Gemini expects one function response per function call, in the same turn.
    const responseParts: Part[] = [];
    for (const call of reply.functionCalls) {
      const result = await runTool(userId, call.name, call.args, pendingAction !== null);
      if (result.pendingAction) {
        pendingAction = result.pendingAction;
      }
      responseParts.push({
        functionResponse: { id: call.id, name: call.name, response: result.output },
      });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  logger.warn({ userId }, 'AI assistant hit the tool round limit');
  return {
    reply: 'Sorry, I couldn’t finish that. Try asking in a simpler way.',
    pendingAction,
    remainingToday,
  };
}

async function runTool(
  userId: number,
  name: string | undefined,
  args: unknown,
  alreadyProposed: boolean,
): Promise<ToolResult> {
  const tool = findTool(name);
  if (!tool) {
    return { output: { error: `Unknown tool "${name}".` } };
  }
  const result = await tool.run(userId, args);

  // One card at a time keeps the confirm step simple and obvious for the user.
  if (result.pendingAction && alreadyProposed) {
    return {
      output: {
        error: 'Only one change can be proposed at a time. Ask the user to confirm the first one.',
      },
    };
  }
  return result;
}

// Our simple { role, text } messages -> Gemini's format. Gemini calls the assistant "model".
function toContents(messages: ChatMessage[]): Content[] {
  const contents: Content[] = [];
  for (const message of messages) {
    contents.push({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.text }],
    });
  }
  return contents;
}

// Turns Gemini failures into errors the user can act on.
async function callModel(model: ChatModel, request: Parameters<ChatModel['generate']>[0]) {
  try {
    return await model.generate(request);
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      // Google's free-tier rate limit (per minute or per day) was hit.
      throw new AppError(
        429,
        'AI_BUSY',
        'The assistant is busy right now. Please try again in a minute.',
      );
    }
    // Wrong key, unknown model, Google down... Log the real cause for us, but don't
    // send it to the browser.
    logger.error({ err: error }, 'AI model call failed');
    throw new AppError(502, 'AI_UNAVAILABLE', 'The assistant is unavailable right now.');
  }
}

// Runs a change the user confirmed, through the same services as the REST API, so the
// same rules apply (ownership, valid category, budgets only on expense categories).
export async function confirmAction(
  userId: number,
  action: PendingAction,
): Promise<{ transaction: TransactionResponse } | { budget: BudgetResponse }> {
  if (action.type === 'ADD_TRANSACTION') {
    return { transaction: await createTransaction(userId, action.input) };
  }
  const { categoryId, monthlyLimitCents } = action.input;
  return { budget: await setBudget(userId, categoryId, monthlyLimitCents) };
}
