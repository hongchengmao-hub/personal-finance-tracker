import { useId, type ComponentProps } from 'react';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  // Shown under the input in red, and announced by screen readers.
  error?: string;
  // Extra help shown under the input when there is no error.
  hint?: string;
};

// A labelled input. Works with React Hook Form's register(): its props (including
// the ref, which React 19 passes like any other prop) go straight to the <input>.
export function TextField({
  label,
  error,
  hint,
  id,
  className = '',
  ...inputProps
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        {...inputProps}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={`block w-full rounded-xl border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted/70 focus:border-spruce focus:outline-none focus-visible:outline-2 ${error ? 'border-brick' : 'border-rule'}`}
      />
      {message && (
        <p id={messageId} className={`mt-1.5 text-sm ${error ? 'text-brick' : 'text-ink-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
