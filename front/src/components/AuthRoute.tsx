import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

import { isLoggedIn } from '../lib/session';

export function RequireAuth({ children }: { children: ReactNode }) {
  return isLoggedIn() ? (
    children
  ) : (
    <Navigate
      to="/login"
      replace
    />
  );
}

export function PublicOnly({ children }: { children: ReactNode }) {
  return isLoggedIn() ? (
    <Navigate
      to="/dashboard"
      replace
    />
  ) : (
    children
  );
}
