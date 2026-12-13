import type { ComponentProps } from 'react';

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  // Shows `loadingText` and blocks clicks while a request is running.
  isLoading?: boolean;
  loadingText?: string;
};

const variantClasses = {
  primary: 'bg-spruce text-white hover:bg-spruce-dark',
  // A second choice next to a primary button, e.g. "Try the demo" under "Log in".
  secondary: 'border border-rule text-ink hover:bg-subtle',
  quiet: 'text-ink-muted hover:bg-subtle hover:text-ink',
  // For actions that destroy data, like delete.
  danger: 'bg-brick text-white hover:bg-brick/90',
};

export function Button({
  variant = 'primary',
  isLoading = false,
  loadingText,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${className}`}
    >
      {isLoading && loadingText ? loadingText : children}
    </button>
  );
}
