// AI assistant endpoints (/api/chat). The server keeps no chat history, so every
// request sends the recent conversation.
import { apiRequest } from './client';

export type ChatMessage = { role: 'user' | 'assistant'; text: string };

// A change the assistant prepared. Nothing is saved until the user confirms it.
export type PendingAction =
  | {
      type: 'ADD_TRANSACTION';
      summary: string;
      input: { categoryId: number; amountCents: number; date: string; description: string };
    }
  | {
      type: 'SET_BUDGET';
      summary: string;
      input: { categoryId: number; monthlyLimitCents: number };
    };

export type ChatReply = {
  reply: string;
  pendingAction: PendingAction | null;
  remainingToday: number;
};

export async function sendChat(messages: ChatMessage[]): Promise<ChatReply> {
  return apiRequest<ChatReply>('/api/chat', { method: 'POST', body: { messages } });
}

// Saves the change through the same rules as the normal pages (the server checks it again).
export async function confirmChatAction(action: PendingAction): Promise<void> {
  await apiRequest('/api/chat/confirm', {
    method: 'POST',
    body: { type: action.type, input: action.input },
  });
}
