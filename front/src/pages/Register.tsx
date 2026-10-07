import { useState, type FormEvent } from 'react';

import AuthLayout from '../components/AuthLayout';
import FormField from '../components/FormField';
import SocialLogin from '../components/SocialLogin';

export default function Register() {
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = String(formData.get('password') ?? '');
    const confirmation = String(formData.get('passwordConfirmation') ?? '');

    setMessage('');

    if (password !== confirmation) {
      setMessage('Les mots de passe ne correspondent pas.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: String(formData.get('username') ?? '').trim(),
          email: String(formData.get('email') ?? '')
            .trim()
            .toLowerCase(),
          password,
        }),
      });

      if (!response.ok) {
        if (response.status === 409) {
          setMessage('Ce nom d’utilisateur ou cet email est déjà utilisé.');
        } else if (response.status === 422) {
          setMessage(
            'Vérifiez votre email, votre pseudo et la longueur du mot de passe.',
          );
        } else {
          setMessage('Inscription impossible pour le moment. Réessayez plus tard.');
        }
        return;
      }

      form.reset();
      setMessage('Compte créé ! Votre inscription a bien été enregistrée.');
    } catch {
      setMessage('Impossible de contacter le serveur.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Créer un compte"
      description="Un compte pour personnaliser votre dashboard."
      footer="Déjà un compte ?"
      link="/login"
      linkLabel="Se connecter"
    >
      <form
        onSubmit={handleSubmit}
        onChange={() => setMessage('')}
        className="space-y-5"
      >
        <FormField
          label="Nom d’utilisateur"
          name="username"
          autoComplete="username"
          placeholder="Votre pseudo"
          minLength={3}
          maxLength={40}
          pattern="[a-zA-Z0-9_\-]+"
          title="Lettres, chiffres, tirets et underscores uniquement."
        />
        <FormField
          label="Adresse email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="vous@exemple.fr"
        />
        <FormField
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="8 caractères minimum"
          minLength={8}
          maxLength={128}
        />
        <FormField
          label="Confirmer le mot de passe"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          placeholder="Retapez votre mot de passe"
          minLength={8}
          maxLength={128}
        />

        <button
          type="submit"
          className="primary-button disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Création en cours…' : 'Créer mon compte'}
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
