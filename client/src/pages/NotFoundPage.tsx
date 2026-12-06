import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-bold tracking-tight">This page doesn’t exist</h1>
      <p className="mt-2 text-ink-muted">Check the address, or go back to your dashboard.</p>
      <Link
        to="/"
        className="mt-6 rounded-md bg-spruce px-4 py-2.5 text-sm font-semibold text-paper hover:bg-spruce-dark"
      >
        Go to dashboard
      </Link>
    </main>
  );
}
