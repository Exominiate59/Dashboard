import { Navigate, Route, Routes } from 'react-router-dom';

import { PublicOnly, RequireAuth } from './components/AuthRoute';
import { isLoggedIn } from './lib/session';
import AuthCallback from './pages/AuthCallback';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';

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
            to={isLoggedIn() ? '/dashboard' : '/login'}
            replace
          />
        }
      />
    </Routes>
  );
}
