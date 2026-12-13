// The assistant conversation: the messages on screen, sending a new one, and
// confirming or cancelling a change the assistant proposed.
//
// The conversation is plain React state, not TanStack Query cache: it isn't data the
// server stores, it only exists in this browser tab. It lives in the app shell, so it
// survives moving between pages, and is gone after logout or a refresh.
import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { confirmChatAction, sendChat, type ChatMessage, type PendingAction } from '../../api/chat';
import { refreshMoneyData } from '../../lib/queryClient';

// The server accepts at most 20 messages; older ones are dropped from what we send.
const MAX_HISTORY = 20;

export type ActionStatus = 'waiting' | 'saving' | 'saved' | 'cancelled';

export type ChatEntry = {
  id: number;
  role: ChatMessage['role'];
  text: string;
  action?: PendingAction;
  actionStatus?: ActionStatus;
  actionError?: string;
};

export function useChat() {
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const nextId = useRef(1);

  const sendMutation = useMutation({ mutationFn: sendChat });

  const confirmMutation = useMutation({
    mutationFn: (entry: ChatEntry) => confirmChatAction(entry.action as PendingAction),
    onMutate: (entry) => updateEntry(entry.id, { actionStatus: 'saving', actionError: undefined }),
    onSuccess: (_data, entry) => {
      updateEntry(entry.id, { actionStatus: 'saved' });
      // A new transaction or budget changes totals, charts and lists everywhere.
      refreshMoneyData(queryClient);
    },
    onError: (error, entry) => {
      updateEntry(entry.id, { actionStatus: 'waiting', actionError: error.message });
    },
  });

  function updateEntry(id: number, changes: Partial<ChatEntry>) {
    setEntries((current) => {
      const updated: ChatEntry[] = [];
      for (const entry of current) {
        updated.push(entry.id === id ? { ...entry, ...changes } : entry);
      }
      return updated;
    });
  }

  function newId() {
    nextId.current += 1;
    return nextId.current;
  }

  // Returns false when sending failed, so the panel can put the text back in the box.
  async function send(text: string): Promise<boolean> {
    const userEntry: ChatEntry = { id: newId(), role: 'user', text };
    // The server needs only role and text, never our card state.
    const history: ChatMessage[] = [];
    for (const entry of [...entries, userEntry]) {
      history.push({ role: entry.role, text: entry.text });
    }

    setEntries((current) => [...current, userEntry]);
    try {
      const reply = await sendMutation.mutateAsync(history.slice(-MAX_HISTORY));
      const assistantEntry: ChatEntry = { id: newId(), role: 'assistant', text: reply.reply };
      if (reply.pendingAction) {
        assistantEntry.action = reply.pendingAction;
        assistantEntry.actionStatus = 'waiting';
      }
      setEntries((current) => [...current, assistantEntry]);
      setRemainingToday(reply.remainingToday);
      return true;
    } catch {
      // Take the unanswered message back out; the error is shown from sendMutation.error.
      setEntries((current) => current.filter((entry) => entry.id !== userEntry.id));
      return false;
    }
  }

  return {
    entries,
    remainingToday,
    send,
    isSending: sendMutation.isPending,
    sendError: sendMutation.error?.message,
    confirm: (entry: ChatEntry) => confirmMutation.mutate(entry),
    cancel: (entry: ChatEntry) => updateEntry(entry.id, { actionStatus: 'cancelled' }),
  };
}

export type Chat = ReturnType<typeof useChat>;
