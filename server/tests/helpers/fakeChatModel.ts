// Test helper: a fake AI model that plays back scripted replies, in order.
// Tests pass it to createApp({ chatModel }), so no test ever calls Google.
import type { FunctionCall } from '@google/genai';
import type { ChatModel, ModelReply, ModelRequest } from '../../src/ai/chatModel.js';

export class FakeChatModel implements ChatModel {
  // Every request the app sent, so tests can check what the model was given.
  readonly requests: ModelRequest[] = [];
  private readonly replies: (ModelReply | Error)[];

  constructor(replies: (ModelReply | Error)[]) {
    this.replies = [...replies];
  }

  // Adds replies later, e.g. once a test knows a category id.
  queue(...replies: (ModelReply | Error)[]) {
    this.replies.push(...replies);
  }

  async generate(request: ModelRequest): Promise<ModelReply> {
    // A copy, because the app keeps adding to the same `contents` array afterwards.
    this.requests.push(structuredClone(request));
    const next = this.replies.shift();
    if (next === undefined) {
      throw new Error('FakeChatModel ran out of scripted replies');
    }
    if (next instanceof Error) {
      throw next;
    }
    return next;
  }
}

// The model answers in plain text.
export function textReply(text: string): ModelReply {
  return { content: { role: 'model', parts: [{ text }] }, functionCalls: [], text };
}

// The model asks us to run one tool.
export function toolCallReply(name: string, args: Record<string, unknown> = {}): ModelReply {
  const call: FunctionCall = { id: `call-${name}`, name, args };
  return {
    content: { role: 'model', parts: [{ functionCall: call }] },
    functionCalls: [call],
    text: '',
  };
}
