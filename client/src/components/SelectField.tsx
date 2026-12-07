import { useId, type ComponentProps } from 'react';

type SelectFieldProps = ComponentProps<'select'> & {
  label: string;
  error?: string;
};

// A labelled <select>, styled like TextField. Pass the <option>s as children.
// Like TextField, it works with React Hook Form's register().
export function SelectField({
  label,
  error,
  id,
  className = '',
  children,
  ...selectProps
}: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const messageId = `${selectId}-message`;

  return (
    <div className={className}>
      <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <select
        {...selectProps}
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        className={`block h-11 w-full rounded-xl border bg-surface px-3 text-base text-ink focus:border-spruce focus:outline-none focus-visible:outline-2 ${error ? 'border-brick' : 'border-rule'}`}
      >
        {children}
      </select>
      {error && (
        <p id={messageId} className="mt-1.5 text-sm text-brick">
          {error}
        </p>
      )}
    </div>
  );
}
