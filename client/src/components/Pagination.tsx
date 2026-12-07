import type { Pagination as PaginationInfo } from '../api/transactions';
import { Button } from './Button';

type PaginationProps = {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
};

// "21–40 of 132" plus Previous / Next buttons.
export function Pagination({ pagination, onPageChange }: PaginationProps) {
  const { page, limit, total, totalPages } = pagination;
  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted"
    >
      <p>
        <span className="font-mono text-ink tabular-nums">
          {first}–{last}
        </span>{' '}
        of <span className="font-mono text-ink tabular-nums">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="quiet" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
          Previous
        </Button>
        <span>
          Page {page} of {totalPages}
        </span>
        <Button
          variant="quiet"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
