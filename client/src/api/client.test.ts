// Unit tests for apiRequest: how responses and failures turn into results or ApiErrors.
import { describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './client';

function respondWith(status: number, body?: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })),
  );
}

describe('apiRequest', () => {
  it('returns the parsed JSON body', async () => {
    respondWith(200, { user: { id: 1 } });

    await expect(apiRequest('/api/auth/me')).resolves.toEqual({ user: { id: 1 } });
  });

  it('sends a JSON body with the right header', async () => {
    respondWith(201, {});

    await apiRequest('/api/categories', { method: 'POST', body: { name: 'Pets' } });

    expect(fetch).toHaveBeenCalledWith('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name":"Pets"}',
      credentials: 'same-origin',
    });
  });

  it('returns undefined for 204 No Content', async () => {
    respondWith(204);

    await expect(apiRequest('/api/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('turns the API’s error JSON into an ApiError', async () => {
    respondWith(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        details: [{ location: 'body', path: 'email', message: 'Enter a valid email address' }],
      },
    });

    const error = await apiRequest('/api/auth/login').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      details: [{ path: 'email' }],
    });
  });

  it('gives a generic error when the response is not our JSON shape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>Bad Gateway</html>', { status: 502 })),
    );

    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      status: 502,
      code: 'UNKNOWN_ERROR',
    });
  });

  it('reports a network failure as status 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });
});
