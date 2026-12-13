// Auth endpoints (/api/auth). Types mirror what the API returns.
import { ApiError, apiRequest } from './client';

export type User = {
  id: number;
  email: string;
  name: string;
  isDemo: boolean;
  createdAt: string;
};

export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; password: string };

// Who is logged in, or null if nobody is. "Not logged in" is a normal answer here,
// not an error, so a 401 becomes null instead of an exception.
export async function getCurrentUser(): Promise<User | null> {
  try {
    const data = await apiRequest<{ user: User }>('/api/auth/me');
    return data.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<User> {
  const data = await apiRequest<{ user: User }>('/api/auth/login', { method: 'POST', body: input });
  return data.user;
}

export async function register(input: RegisterInput): Promise<User> {
  const data = await apiRequest<{ user: User }>('/api/auth/register', {
    method: 'POST',
    body: input,
  });
  return data.user;
}

// "Try demo": the server resets the shared demo account and logs us in to it.
export async function startDemo(): Promise<User> {
  const data = await apiRequest<{ user: User }>('/api/auth/demo', { method: 'POST' });
  return data.user;
}

export async function logout(): Promise<void> {
  await apiRequest<void>('/api/auth/logout', { method: 'POST' });
}
