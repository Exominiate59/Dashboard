import { Navigate, Route, Routes } from 'react-router-dom';

import { PublicOnly, RequireAdmin, RequireAuth } from './components/AuthRoute';
import { isAdmin, isLoggedIn } from './lib/session';
import Admin from './pages/Admin';
import AuthCallback from './pages/AuthCallback';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';
import Services from './pages/Services';

export default function App() {
  return (
    <Routes>
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <Admin />
          </RequireAdmin>
        }
      />
      <Route
        path="/services"
        element={
          <RequireAuth>
            <Services />
          </RequireAuth>
        }
      />
      <Route
        path="/login"
        element={
          <PublicOnly>
            <Login />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <Register />
          </PublicOnly>
        }
      />
      <Route
        path="/auth/callback"
        element={<AuthCallback />}
      />
      <Route
        path="*"
        element={
          <Navigate
            to={isLoggedIn() ? (isAdmin() ? '/admin' : '/dashboard') : '/login'}
            replace
          />
        }
      />
    </Routes>
  );
}
