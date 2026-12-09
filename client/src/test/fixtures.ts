// Sample data and fake API answers shared by the page tests.
import type { Category } from '../api/categories';
import { sampleUser } from './renderApp';

export const sampleCategories: Category[] = [
  { id: 1, name: 'Groceries', type: 'EXPENSE', color: '#16a34a' },
  { id: 2, name: 'Rent', type: 'EXPENSE', color: '#4f46e5' },
  { id: 3, name: 'Salary', type: 'INCOME', color: '#0891b2' },
];

// What every logged-in page asks for on load: who am I, create due recurring
// transactions, and (for forms and pickers) the categories.
export const loggedInHandlers = {
  'GET /api/auth/me': { status: 200, body: { user: sampleUser } },
  'POST /api/recurring/generate': { status: 200, body: { createdCount: 0 } },
  'GET /api/categories': { status: 200, body: { categories: sampleCategories } },
};

// The JSON body of the first request to `url` with `method`, or undefined if none.
export function sentBody(
  fetchMock: { mock: { calls: [string, RequestInit?][] } },
  method: string,
  url: string,
): unknown {
  for (const [calledUrl, init] of fetchMock.mock.calls) {
    if (calledUrl === url && init?.method === method) {
      return init.body ? (JSON.parse(init.body as string) as unknown) : null;
    }
  }
  return undefined;
}
