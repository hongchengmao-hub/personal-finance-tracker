// Test helpers: render the real app at a given URL, with a fake API behind fetch.
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { routes } from '../routes';

type FakeResponse = { status: number; body?: unknown };
// Keyed by "METHOD /path", e.g. "POST /api/auth/login". A function gets the request body.
type Handlers = Record<string, FakeResponse | ((body: unknown) => FakeResponse)>;

// Replaces fetch with a fake API. Requests without a handler fail the test loudly.
export function mockApi(handlers: Handlers) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    const handler = handlers[key];
    if (!handler) {
      throw new Error(`No fake API handler for ${key}`);
    }
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    const result = typeof handler === 'function' ? handler(body) : handler;
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// Renders all app routes in memory, starting at `path`. Returns the router so tests
// can check where the user ended up.
export function renderApp(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

export const sampleUser = {
  id: 1,
  email: 'sam@example.com',
  name: 'Sam Lee',
  isDemo: false,
  createdAt: '2026-11-01T00:00:00.000Z',
};

export const notLoggedIn = {
  status: 401,
  body: { error: { code: 'UNAUTHORIZED', message: 'You need to log in' } },
};
