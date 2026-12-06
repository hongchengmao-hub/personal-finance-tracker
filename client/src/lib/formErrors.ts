// Shows an API error on a React Hook Form form: field problems next to their inputs,
// anything else as one message above the button.
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../api/client';

export function showApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldNames: Path<T>[],
) {
  if (error instanceof ApiError) {
    // 400 from validate(): one entry per invalid field. The client-side Zod schema
    // usually catches these first, but the server is the one that decides.
    let shownOnField = false;
    for (const issue of error.details) {
      const field = issue.path as Path<T>;
      if (fieldNames.includes(field)) {
        setError(field, { message: issue.message });
        shownOnField = true;
      }
    }
    if (shownOnField) {
      return;
    }
    setError('root', { message: error.message });
    return;
  }
  setError('root', { message: 'Something went wrong. Please try again.' });
}
