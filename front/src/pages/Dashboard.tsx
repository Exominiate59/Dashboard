import { Navigate, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import ForecastWidget from '../widgets/ForecastWidget';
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
    <main className="min-h-screen bg-slate-50 px-5 py-8 sm:px-8">
      <header className="mx-auto mb-10 flex w-full max-w-5xl flex-wrap items-center justify-between gap-4">
        <div>
          <Badge
            variant="secondary"
            className="gap-2 bg-indigo-50 text-indigo-700"
          >
            <LayoutDashboard aria-hidden="true" /> Dashboard
          </Badge>
          <h1 className="mt-3 break-words text-3xl font-bold tracking-tight text-slate-900">
            Bonjour, {username}
          </h1>
        </div>

        <Button
          type="button"
          onClick={handleLogout}
          variant="outline"
          className="h-10 bg-white"
        >
          <LogOut aria-hidden="true" />
          Se déconnecter
        </Button>
      </header>

      <section
        aria-label="Widgets météo"
        className="mx-auto flex w-full max-w-5xl flex-wrap items-start justify-center gap-6"
      >
        <WeatherWidget />
        <ForecastWidget />
      </section>
    </main>
  );
}
