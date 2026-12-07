import { useEffect, useId, useRef, type ReactNode } from 'react';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

// A modal built on the browser's own <dialog> element. showModal() gives us, for free:
// focus moves into the dialog, Tab stays inside it, Escape closes it, and the page
// behind can't be clicked.
export function Dialog({ open, onClose, title, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // <dialog> is opened and closed by calling methods, not by a prop, so keep it in
  // step with `open` here.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      // Fires when Escape closes it, so the parent's state follows.
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-card bg-surface p-6 text-ink backdrop:bg-ink/40 sm:p-8"
    >
      <h2 id={titleId} className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      {/* Only render the contents while open, so a form starts fresh each time. */}
      {open && <div className="mt-6">{children}</div>}
    </dialog>
  );
}
