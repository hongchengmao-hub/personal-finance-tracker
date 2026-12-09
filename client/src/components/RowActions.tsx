import { Icon } from './Icon';

type RowActionsProps = {
  // Names the row for screen readers: "Edit Rent", "Delete Rent".
  label: string;
  onEdit: () => void;
  onDelete: () => void;
};

// The edit and delete icon buttons at the end of a list row.
export function RowActions({ label, onEdit, onDelete }: RowActionsProps) {
  return (
    <span className="inline-flex whitespace-nowrap">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        title="Edit"
        className="inline-flex size-11 items-center justify-center rounded-xl text-ink-muted hover:bg-subtle hover:text-ink"
      >
        <Icon name="edit" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${label}`}
        title="Delete"
        className="inline-flex size-11 items-center justify-center rounded-xl text-ink-muted hover:bg-brick-wash hover:text-brick"
      >
        <Icon name="trash" />
      </button>
    </span>
  );
}
