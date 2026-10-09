import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { refreshRole, saveSession } from '../lib/session';

type ExchangeResponse = {
  access_token: string;
  username: string;
};

// The back sends the browser here with a one-time code: trade it for a session.
export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // The code works once: never send it twice (React runs effects twice in development).
  const started = useRef(false);

  useEffect(() => {
    document.title = 'Connexion | Dashboard';
    if (started.current) return;
    started.current = true;

    const code = searchParams.get('code');
    if (!code) {
      navigate('/login?social=error', { replace: true });
      return;
    }

    fetch('/api/auth/oauth/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('exchange failed');
        const data = (await response.json()) as ExchangeResponse;
        saveSession(data.access_token, data.username);
        const role = await refreshRole();
        navigate(role === 'admin' ? '/admin' : '/dashboard', { replace: true });
      })
      .catch(() => navigate('/login?social=error', { replace: true }));
  }, [navigate, searchParams]);

  return (
    <main
      role="status"
      className="flex min-h-svh items-center justify-center px-5 text-sm text-muted-foreground"
    >
      Connexion en cours…
    </main>
  );
}
