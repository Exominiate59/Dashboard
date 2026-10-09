import { authFetch } from './client';

export type AdminUser = {
  id: string;
  username: string;
  email: string | null;
  role: 'user' | 'admin';
  widgets: number;
  services: string[];
};

export type AdminStats = {
  users: number;
  admins: number;
  widgets: number;
  widgets_by_service: Record<string, number>;
};

async function read<T>(response: Response): Promise<T> {
  if (response.status === 403) throw new Error('Réservé aux administrateurs.');
  if (response.status === 409) {
    throw new Error('Action impossible sur votre propre compte.');
  }
  if (response.status === 404) throw new Error('Utilisateur introuvable.');
  if (!response.ok) throw new Error('Le serveur est indisponible pour le moment.');
  return response.json() as Promise<T>;
}

export async function listUsers(): Promise<AdminUser[]> {
  return read(await authFetch('/api/admin/users'));
}

export async function getStats(): Promise<AdminStats> {
  return read(await authFetch('/api/admin/stats'));
}

export async function setRole(
  userId: string,
  role: 'user' | 'admin',
): Promise<AdminUser> {
  return read(
    await authFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  );
}

export async function deleteUser(userId: string): Promise<void> {
  const response = await authFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
  if (response.status === 409) {
    throw new Error('Vous ne pouvez pas supprimer votre propre compte.');
  }
  if (!response.ok) throw new Error('Suppression impossible.');
}
