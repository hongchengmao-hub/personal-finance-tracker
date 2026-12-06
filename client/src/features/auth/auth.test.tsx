// Component tests for login, register, logout and the route guards, using the real
// routes with a fake API.
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, notLoggedIn, renderApp, sampleUser } from '../../test/renderApp';

// Every logged-in page load also asks the API to create due recurring transactions.
const generateRecurring = { status: 200, body: { createdCount: 0 } };

describe('route guards', () => {
  it('sends a logged-out visitor to the login page', async () => {
    mockApi({ 'GET /api/auth/me': notLoggedIn });

    const router = renderApp('/budgets');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('sends a logged-in user away from the login page to the dashboard', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: { user: sampleUser } },
      'POST /api/recurring/generate': generateRecurring,
    });

    renderApp('/login');

    expect(await screen.findByRole('heading', { name: /, Sam$/ })).toBeInTheDocument();
  });

  it('shows a retry button when the server can’t be reached', async () => {
    mockApi({
      'GET /api/auth/me': { status: 503, body: { error: { code: 'X', message: 'Down' } } },
    });

    renderApp('/');

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('login', () => {
  it('shows field errors without calling the API when the form is empty', async () => {
    const fetchMock = mockApi({ 'GET /api/auth/me': notLoggedIn });
    renderApp('/login');

    await userEvent.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    // Only the /me check ran; the login request was never sent.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows the API’s message for a wrong password', async () => {
    mockApi({
      'GET /api/auth/me': notLoggedIn,
      'POST /api/auth/login': {
        status: 401,
        body: { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
      },
    });
    renderApp('/login');

    await userEvent.type(await screen.findByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('logs in and returns to the page the user first asked for', async () => {
    let sentBody: unknown;
    mockApi({
      'GET /api/auth/me': notLoggedIn,
      'POST /api/auth/login': (body) => {
        sentBody = body;
        return { status: 200, body: { user: sampleUser } };
      },
      'POST /api/recurring/generate': generateRecurring,
    });
    const router = renderApp('/budgets');

    await userEvent.type(await screen.findByLabelText('Email'), '  sam@example.com ');
    await userEvent.type(screen.getByLabelText('Password'), 'correct-password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Budgets' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/budgets');
    // The schema trimmed the email before sending it.
    expect(sentBody).toEqual({ email: 'sam@example.com', password: 'correct-password' });
  });
});

describe('register', () => {
  it('shows "email taken" on the email field', async () => {
    mockApi({
      'GET /api/auth/me': notLoggedIn,
      'POST /api/auth/register': {
        status: 409,
        body: { error: { code: 'CONFLICT', message: 'An account with this email already exists' } },
      },
    });
    renderApp('/register');

    await userEvent.type(await screen.findByLabelText('Name'), 'Sam Lee');
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('An account with this email already exists. Log in instead.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('rejects a short password before calling the API', async () => {
    mockApi({ 'GET /api/auth/me': notLoggedIn });
    renderApp('/register');

    await userEvent.type(await screen.findByLabelText('Password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Use at least 8 characters')).toBeInTheDocument();
  });

  it('creates the account and opens the dashboard', async () => {
    mockApi({
      'GET /api/auth/me': notLoggedIn,
      'POST /api/auth/register': { status: 201, body: { user: sampleUser } },
      'POST /api/recurring/generate': generateRecurring,
    });
    renderApp('/register');

    await userEvent.type(await screen.findByLabelText('Name'), 'Sam Lee');
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: /, Sam$/ })).toBeInTheDocument();
  });
});

describe('app shell', () => {
  it('generates due recurring transactions when the app loads', async () => {
    const fetchMock = mockApi({
      'GET /api/auth/me': { status: 200, body: { user: sampleUser } },
      'POST /api/recurring/generate': generateRecurring,
    });

    renderApp('/');

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/recurring/generate', expect.anything()),
    );
  });

  it('logs out and returns to the login page', async () => {
    mockApi({
      'GET /api/auth/me': { status: 200, body: { user: sampleUser } },
      'POST /api/recurring/generate': generateRecurring,
      'POST /api/auth/logout': { status: 204 },
    });
    const router = renderApp('/');

    // There are two "Log out" buttons (mobile bar and sidebar); jsdom shows both.
    const [logoutButton] = await screen.findAllByRole('button', { name: 'Log out' });
    await userEvent.click(logoutButton);

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows a not-found page for unknown addresses', async () => {
    mockApi({});

    renderApp('/no-such-page');

    expect(
      await screen.findByRole('heading', { name: 'This page doesn’t exist' }),
    ).toBeInTheDocument();
  });
});
