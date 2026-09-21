import { Navigate, useNavigate } from 'react-router-dom';

import WeatherWidget from '../widgets/WeatherWidget';

export default function Dashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem('username');

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    navigate('/login', { replace: true });
  }

  if (!username) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return (
    <main className="min-h-screen px-5 py-8 sm:px-8">
      <header className="mx-auto mb-10 flex w-full max-w-5xl flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-indigo-700">Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Bonjour, {username}
          </h1>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          Se déconnecter
        </button>
      </header>

      <div className="mx-auto flex w-full max-w-5xl justify-center">
        <WeatherWidget />
      </div>
    </main>
  );
}
