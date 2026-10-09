import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import AuthLayout from '../components/AuthLayout';
import FormField from '../components/FormField';
import SocialLogin from '../components/SocialLogin';
import { socialMessage } from '../lib/social';
import { saveSession } from '../lib/session';

type LoginResponse = {
  access_token: string;
  username: string;
  role?: string;
};

export default function Login() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [message, setMessage] = useState(() => socialMessage(searchParams.get('social')));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  // The status came from the redirect: keep the message, drop it from the address.
  useEffect(() => {
    if (searchParams.has('social')) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    const formData = new FormData(event.currentTarget);

    setMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(formData.get('email') ?? '')
            .trim()
            .toLowerCase(),
          password: String(formData.get('password') ?? ''),
        }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          setMessage('Email ou mot de passe incorrect.');
        } else {
          setMessage('Connexion impossible pour le moment. Réessayez plus tard.');
        }
        return;
      }

      const data = (await response.json()) as LoginResponse;
      saveSession(data.access_token, data.username, data.role ?? 'user');
      navigate(data.role === 'admin' ? '/admin' : '/dashboard');
    } catch {
      setMessage('Impossible de contacter le serveur.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Connexion"
      description="Connectez-vous pour retrouver votre dashboard."
      footer="Pas encore de compte ?"
      link="/register"
      linkLabel="Créer un compte"
    >
      <form
        onSubmit={handleSubmit}
        onChange={() => setMessage('')}
        className="space-y-5"
      >
        <FormField
          label="Adresse email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="vous@exemple.fr"
        />
        <FormField
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Votre mot de passe"
        />

        <button
          type="submit"
          className="primary-button disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Connexion en cours…' : 'Se connecter'}
        </button>

        {message && (
          <p
            role="status"
            className="rounded-lg bg-accent p-3 text-sm leading-6 text-foreground"
          >
            {message}
          </p>
        )}
      </form>

      <SocialLogin />
    </AuthLayout>
  );
}
