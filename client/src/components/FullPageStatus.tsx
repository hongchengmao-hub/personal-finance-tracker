import type { ReactNode } from 'react';

// A centered message for whole-page states: loading, or "couldn't load".
export function FullPageStatus({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh items-center justify-center px-4 text-center text-ink-muted">
      <div role="status">{children}</div>
    </main>
  );
}
