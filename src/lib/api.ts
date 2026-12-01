import { User } from 'firebase/auth';

export async function apiRequest<T>(
  user: User | null,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!user) {
    throw new Error('Please sign in to continue.');
  }

  const token = await user.getIdToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const method = (options.method || 'GET').toUpperCase();
    let message = `${method} ${path} failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        message = `${payload.error} (${response.status} on ${method} ${path})`;
      }
    } catch {
      // ignore non-json error response
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}
