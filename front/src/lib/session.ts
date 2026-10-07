const TOKEN_KEY = 'token';
const USERNAME_KEY = 'username';

export function isLoggedIn(): boolean {
  return Boolean(localStorage.getItem(TOKEN_KEY) && localStorage.getItem(USERNAME_KEY));
}

export function saveSession(token: string, username: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USERNAME_KEY, username);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USERNAME_KEY);
}
