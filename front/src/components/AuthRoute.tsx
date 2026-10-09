import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

import { isAdmin, isLoggedIn } from '../lib/session';

export function RequireAuth({ children }: { children: ReactNode }) {
  if (!isLoggedIn()) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return isAdmin() ? (
    <Navigate
      to="/admin"
      replace
    />
  ) : (
    children
  );
}

export function PublicOnly({ children }: { children: ReactNode }) {
  return isLoggedIn() ? (
    <Navigate
      to={isAdmin() ? '/admin' : '/dashboard'}
      replace
    />
  ) : (
    children
  );
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  if (!isLoggedIn()) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return isAdmin() ? (
    children
  ) : (
    <Navigate
      to="/dashboard"
      replace
    />
  );
}
