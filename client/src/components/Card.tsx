import type { ComponentProps } from 'react';

// The white rounded box every section of a page sits in.
export function Card({ className = '', ...rest }: ComponentProps<'section'>) {
  return <section {...rest} className={`rounded-card bg-surface p-5 sm:p-6 ${className}`} />;
}
