import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import type { ChatEntry } from './useChat';

type ActionCardProps = {
  entry: ChatEntry;
  onConfirm: () => void;
  onCancel: () => void;
};

// A change the assistant prepared. This card is the "human in the loop": nothing is
// saved until the user presses Confirm here.
export function ActionCard({ entry, onConfirm, onCancel }: ActionCardProps) {
  if (!entry.action) {
    return null;
  }
  const status = entry.actionStatus ?? 'waiting';
  const title = entry.action.type === 'ADD_TRANSACTION' ? 'New transaction' : 'Budget change';

  return (
    <div className="mt-2 rounded-2xl border border-rule bg-surface p-4">
      <p className="text-xs font-medium text-ink-muted">{title}</p>
      <p className="mt-1 text-sm font-medium">{entry.action.summary}</p>

      {entry.actionError && (
        <p role="alert" className="mt-3 rounded-xl bg-brick-wash px-3 py-2 text-sm text-brick">
          {entry.actionError}
        </p>
      )}

      {status === 'saved' && (
        <p className="mt-3 flex items-center gap-2 text-sm font-medium text-positive-ink">
          <Icon name="check" className="size-4" />
          Saved
        </p>
      )}
      {status === 'cancelled' && <p className="mt-3 text-sm text-ink-muted">Cancelled</p>}

      {(status === 'waiting' || status === 'saving') && (
        <div className="mt-3 flex gap-2">
          <Button
            onClick={onConfirm}
            isLoading={status === 'saving'}
            loadingText="Saving…"
            className="min-h-10 px-4"
          >
            Confirm
          </Button>
          <Button
            variant="quiet"
            onClick={onCancel}
            disabled={status === 'saving'}
            className="min-h-10 px-4"
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
