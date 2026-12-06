import type { ComponentProps } from 'react';

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'quiet';
  // Shows `loadingText` and blocks clicks while a request is running.
  isLoading?: boolean;
  loadingText?: string;
};

const variantClasses = {
  primary: 'bg-spruce text-paper hover:bg-spruce-dark',
  quiet: 'text-ink-muted hover:bg-mint hover:text-ink',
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
      className={`inline-flex items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${className}`}
    >
      {isLoading && loadingText ? loadingText : children}
    </button>
  );
}
