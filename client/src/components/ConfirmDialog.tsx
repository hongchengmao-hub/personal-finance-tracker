import type { ReactNode } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { FormAlert } from './FormAlert';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  // While the request runs: shows "Deleting…" and blocks a second click.
  isPending?: boolean;
  // Shown when the request failed, e.g. "This category is used by transactions".
  error?: string;
};

// "Are you sure?" before a destructive action like delete.
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  isPending = false,
  error,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      <p className="text-ink-muted">{message}</p>
      {error && (
        <div className="mt-4">
          <FormAlert message={error} />
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} isLoading={isPending} loadingText="Deleting…">
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
