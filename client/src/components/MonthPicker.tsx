import { formatMonth, shiftMonth } from '../lib/dates';
import { Button } from './Button';

type MonthPickerProps = {
  month: string; // "YYYY-MM"
  onChange: (month: string) => void;
};

// "‹ Previous   November 2026   Next ›"
export function MonthPicker({ month, onChange }: MonthPickerProps) {
  return (
    <div className="flex items-center gap-1 rounded-full bg-surface p-1">
      <Button variant="quiet" onClick={() => onChange(shiftMonth(month, -1))}>
        Previous
      </Button>
      {/* aria-live: screen readers announce the new month when it changes. */}
      <p aria-live="polite" className="min-w-36 text-center text-sm font-semibold">
        {formatMonth(month)}
      </p>
      <Button variant="quiet" onClick={() => onChange(shiftMonth(month, 1))}>
        Next
      </Button>
    </div>
  );
}
