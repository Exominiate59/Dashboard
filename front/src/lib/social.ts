export type SocialProvider = 'github' | 'google';

export const SOCIAL_PROVIDERS: Record<SocialProvider, string> = {
  github: 'GitHub',
  google: 'Google',
};

const MESSAGES: Record<string, string> = {
  denied: 'Connexion annulée : vous avez refusé l’accès.',
  email_taken:
    'Un compte existe déjà avec cet email. Connectez-vous avec votre mot de passe.',
  disabled: 'Cette connexion n’est pas disponible sur ce serveur.',
  error: 'La connexion a échoué. Réessayez dans un instant.',
};

export function socialMessage(status: string | null): string {
  return status ? (MESSAGES[status] ?? MESSAGES.error) : '';
}
