const TOKEN_KEY = 'token';
const USERNAME_KEY = 'username';
const ROLE_KEY = 'role';

export function isLoggedIn(): boolean {
  return Boolean(localStorage.getItem(TOKEN_KEY) && localStorage.getItem(USERNAME_KEY));
}

export function saveSession(token: string, username: string, role = 'user') {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USERNAME_KEY, username);
  localStorage.setItem(ROLE_KEY, role);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USERNAME_KEY);
  localStorage.removeItem(ROLE_KEY);
}

export function getRole(): string {
  return localStorage.getItem(ROLE_KEY) ?? 'user';
}

export function isAdmin(): boolean {
  return getRole() === 'admin';
}

export async function refreshRole(): Promise<string> {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return 'user';

  const response = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return getRole();

  const data = (await response.json()) as { role?: string };
  const role = data.role ?? 'user';
  localStorage.setItem(ROLE_KEY, role);
  return role;
}
