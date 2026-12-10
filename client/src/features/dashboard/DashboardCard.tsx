import { useId, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';

type DashboardCardProps = {
  title: string;
  // Usually a link to the full page, e.g. "Manage" -> /budgets.
  action?: ReactNode;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  // True while the previous month is still on screen and the new one loads.
  isRefreshing?: boolean;
  className?: string;
  children: ReactNode;
};

// One dashboard card: a title, then loading, error, or the content. Each card loads
// on its own, so one slow or failed request doesn't blank the whole dashboard.
export function DashboardCard({
  title,
  action,
  isPending,
  isError,
  onRetry,
  isRefreshing = false,
  className = '',
  children,
}: DashboardCardProps) {
  const headingId = useId();

  let body: ReactNode;
  if (isPending) {
    body = <p className="py-6 text-sm text-ink-muted">Loading…</p>;
  } else if (isError) {
    body = (
      <div className="py-6">
        <p className="text-sm text-ink-muted">Couldn’t load this.</p>
        <Button variant="quiet" onClick={onRetry} className="mt-2 -ml-5">
          Try again
        </Button>
      </div>
    );
  } else {
    // Keep the old numbers on screen, faded, instead of flashing a loading state.
    body = <div className={isRefreshing ? 'opacity-60' : undefined}>{children}</div>;
  }

  return (
    <Card aria-labelledby={headingId} className={`flex min-w-0 flex-col ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={headingId} className="font-medium text-ink-muted">
          {title}
        </h2>
        {action}
      </div>
      {body}
    </Card>
  );
}
