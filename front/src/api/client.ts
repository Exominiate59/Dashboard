import { clearSession } from '../lib/session';

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem('token');
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(path, { ...init, headers });

  // The token is expired or invalid: end the session instead of leaving a broken dashboard.
  if (response.status === 401 && token) {
    clearSession();
    window.location.assign('/login');
  }
  return response;
}
