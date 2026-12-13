import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { FormAlert } from '../../components/FormAlert';
import { Icon } from '../../components/Icon';
import { ActionCard } from './ActionCard';
import { toPlainText } from './plainText';
import type { Chat } from './useChat';

// Must match the server's limit.
const MAX_MESSAGE_LENGTH = 2000;

const SUGGESTIONS = [
  'How much did I spend this month?',
  'Am I over budget anywhere?',
  'Help me plan a grocery budget',
  'Add a $12 lunch today',
];

type ChatPanelProps = {
  open: boolean;
  onClose: () => void;
  chat: Chat;
};

// The assistant, as a panel that slides over the right side of the page.
//
// Built on <dialog> + showModal() like our Dialog component (focus moves in, Tab stays
// in, Escape closes), but its contents stay rendered while closed, so a half-typed
// message and the scroll position are still there when it opens again.
export function ChatPanel({ open, onClose, chat }: ChatPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [draft, setDraft] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
      // Start in the message box rather than on the close button.
      inputRef.current?.focus();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) {
      log.scrollTop = log.scrollHeight;
    }
  }, [chat.entries, chat.isSending]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chat.isSending) {
      return;
    }
    setDraft('');
    const sent = await chat.send(trimmed);
    if (!sent) {
      // Put the message back so the user can try again without retyping it.
      setDraft(trimmed);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  // Clicking the dimmed page beside the panel closes it. The browser reports a click on
  // the backdrop as a click on the <dialog> itself, so we check two things: the click
  // landed on the dialog (not on something inside it), and it was outside the panel's box.
  function handleDialogClick(event: MouseEvent<HTMLDialogElement>) {
    const dialog = event.currentTarget;
    if (event.target !== dialog) {
      return;
    }
    const box = dialog.getBoundingClientRect();
    const isInsidePanel =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!isInsidePanel) {
      onClose();
    }
  }

  // Enter sends; Shift+Enter starts a new line.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send(draft);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleDialogClick}
      aria-labelledby={titleId}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-paper p-0 text-ink backdrop:bg-ink/30 sm:p-3"
    >
      <div className="flex h-full flex-col overflow-hidden bg-paper sm:rounded-card">
        <header className="flex items-center justify-between gap-3 bg-surface px-5 py-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              Assistant
            </h2>
            <p className="text-xs text-ink-muted">
              {chat.remainingToday === null
                ? 'Asks before changing anything'
                : `${chat.remainingToday} ${chat.remainingToday === 1 ? 'message' : 'messages'} left today`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant"
            className="flex size-11 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <Icon name="close" />
          </button>
        </header>

        <div
          ref={logRef}
          role="log"
          aria-label="Conversation"
          aria-live="polite"
          className="flex-1 space-y-3 overflow-y-auto px-5 py-4"
        >
          {chat.entries.length === 0 && (
            <div>
              <p className="text-sm text-ink-muted">
                Ask about your spending, your budgets or how the app works. I’ll ask before adding
                or changing anything.
              </p>
              <ul className="mt-4 flex flex-col items-start gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <li key={suggestion}>
                    <button
                      type="button"
                      onClick={() => void send(suggestion)}
                      disabled={chat.isSending}
                      className="rounded-full border border-rule bg-surface px-4 py-2 text-left text-sm transition-colors hover:border-spruce hover:text-spruce disabled:opacity-60"
                    >
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {chat.entries.map((entry) =>
            entry.role === 'user' ? (
              <div key={entry.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-spruce px-4 py-2.5 text-sm whitespace-pre-line text-white">
                  <span className="sr-only">You: </span>
                  {entry.text}
                </p>
              </div>
            ) : (
              <div key={entry.id} className="max-w-[92%]">
                <p className="rounded-2xl rounded-bl-md bg-surface px-4 py-2.5 text-sm whitespace-pre-line">
                  <span className="sr-only">Assistant: </span>
                  {toPlainText(entry.text)}
                </p>
                <ActionCard
                  entry={entry}
                  onConfirm={() => chat.confirm(entry)}
                  onCancel={() => chat.cancel(entry)}
                />
              </div>
            ),
          )}

          {chat.isSending && (
            <p className="text-sm text-ink-muted" aria-busy="true">
              Thinking…
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2 bg-surface px-4 py-3">
          <FormAlert message={chat.sendError} />
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Message the assistant</span>
              <textarea
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder="Ask a question…"
                className="block w-full resize-none rounded-xl border border-rule bg-paper px-3 py-2.5 text-sm placeholder:text-ink-muted/80"
              />
            </label>
            <button
              type="submit"
              disabled={chat.isSending || draft.trim() === ''}
              aria-label="Send message"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-spruce text-white transition-colors hover:bg-spruce-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="send" />
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
