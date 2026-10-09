import { authFetch } from './client';

export type ServiceSubscription = {
  name: string;
  access: 'free' | 'oauth' | 'manual';
  subscribed: boolean;
  account: string | null;
  subscribed_at: string | null;
  subscribe_method: 'none' | 'oauth' | 'form';
  subscribe_url: string | null;
};

async function failure(response: Response, fallback: string): Promise<Error> {
  const body = await response.json().catch(() => null);
  return new Error(typeof body?.detail === 'string' ? body.detail : fallback);
}

export async function listServices(): Promise<ServiceSubscription[]> {
  const response = await authFetch('/api/services');
  if (!response.ok) throw await failure(response, 'Impossible de charger vos services.');
  return response.json();
}

export async function subscribeRiot(
  riotId: string,
  region: string,
): Promise<ServiceSubscription> {
  const response = await authFetch('/api/services/riot/subscription', {
    method: 'POST',
    body: JSON.stringify({ riot_id: riotId, region }),
  });
  if (!response.ok) throw await failure(response, "L'abonnement a échoué.");
  return response.json();
}

// Services linked through OAuth: the back returns the consent URL of the provider.
export async function startOAuth(loginUrl: string): Promise<string> {
  const response = await authFetch(loginUrl);
  if (!response.ok) throw await failure(response, 'Liaison impossible pour le moment.');
  const data = (await response.json()) as { authorize_url: string };
  return data.authorize_url;
}

// Returns how many widgets were removed from the dashboard with the subscription.
export async function unsubscribeService(name: string): Promise<number> {
  const response = await authFetch(`/api/services/${name}/subscription`, {
    method: 'DELETE',
  });
  if (!response.ok) throw await failure(response, 'Le désabonnement a échoué.');
  const data = (await response.json()) as { removed_widgets: number };
  return data.removed_widgets;
}
