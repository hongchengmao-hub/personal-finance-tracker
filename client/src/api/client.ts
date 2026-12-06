// The one place the frontend talks to the API. Every endpoint function calls apiRequest().
//
// - URLs are relative ("/api/..."): Vite's dev proxy (and CloudFront in production)
//   forwards them to Express, so the API is on the same origin as the page.
// - The login cookie is httpOnly, so this code never sees the token. The browser
//   attaches the cookie automatically to same-origin requests.
// - Every failed request becomes an ApiError with the API's error code and message.

// One invalid field, as listed by the API's validate() middleware.
export type FieldIssue = {
  location: 'body' | 'params' | 'query';
  path: string;
  message: string;
};

export class ApiError extends Error {
  // HTTP status, or 0 when the server could not be reached at all.
  readonly status: number;
  // The API's error code, e.g. 'VALIDATION_ERROR', 'UNAUTHORIZED', 'CONFLICT'.
  readonly code: string;
  readonly details: FieldIssue[];

  constructor(status: number, code: string, message: string, details: FieldIssue[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Send cookies with same-origin requests (the browser default, stated for clarity).
      credentials: 'same-origin',
    });
  } catch {
    // fetch only throws when there is no response at all: offline, or the API is down.
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Can’t reach the server. Check your connection and try again.',
    );
  }

  // 204 No Content (e.g. logout, delete) has no body to parse.
  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw toApiError(response.status, data);
  }
  return data as T;
}

// The API always answers errors as { error: { code, message, details? } }. Anything
// else (e.g. an HTML error page from a proxy) gets a generic message.
function toApiError(status: number, data: unknown): ApiError {
  if (typeof data === 'object' && data !== null && 'error' in data) {
    const error = (data as { error: { code: string; message: string; details?: unknown } }).error;
    const details = Array.isArray(error.details) ? (error.details as FieldIssue[]) : [];
    return new ApiError(status, error.code, error.message, details);
  }
  return new ApiError(status, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.');
}
