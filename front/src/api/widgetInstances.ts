import { authFetch } from './client';

export type WidgetInstance = {
  id: string;
  service: string;
  widget: string;
  config: Record<string, string>;
  refresh_rate: number;
  position: number;
};

export async function listInstances(): Promise<WidgetInstance[]> {
  const response = await authFetch('/api/widget-instances');
  if (!response.ok) throw new Error('Impossible de charger vos widgets.');
  return response.json();
}

export async function createInstance(
  service: string,
  widget: string,
  refreshRate: number,
): Promise<WidgetInstance> {
  const response = await authFetch('/api/widget-instances', {
    method: 'POST',
    body: JSON.stringify({ service, widget, config: {}, refresh_rate: refreshRate }),
  });
  if (!response.ok) {
    // The back explains why (for example: service not activated).
    const body = await response.json().catch(() => null);
    throw new Error(
      typeof body?.detail === 'string' ? body.detail : "Impossible d'ajouter ce widget.",
    );
  }
  return response.json();
}

export async function updateInstance(
  id: string,
  changes: { config?: Record<string, string>; refresh_rate?: number },
): Promise<WidgetInstance> {
  const response = await authFetch(`/api/widget-instances/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  });
  if (!response.ok) throw new Error('Impossible d’enregistrer ce widget.');
  return response.json();
}

export async function deleteInstance(id: string): Promise<void> {
  const response = await authFetch(`/api/widget-instances/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error('Impossible de supprimer ce widget.');
}

export async function reorderInstances(ids: string[]): Promise<WidgetInstance[]> {
  const response = await authFetch('/api/widget-instances/reorder', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
  if (!response.ok) throw new Error('Impossible d’enregistrer le nouvel ordre.');
  return response.json();
}
