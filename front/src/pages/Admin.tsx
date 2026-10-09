import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoaderCircle, LogOut, ShieldCheck, Trash2, UserCog } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import Logo from '../components/Logo';
import { clearSession } from '../lib/session';
import {
  deleteUser,
  getStats,
  listUsers,
  setRole,
  type AdminStats,
  type AdminUser,
} from '../api/admin';

export default function Admin() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Administration | Dashboard';
    void reload();
  }, []);

  async function reload() {
    setError('');
    try {
      const [loadedUsers, loadedStats] = await Promise.all([listUsers(), getStats()]);
      setUsers(loadedUsers);
      setStats(loadedStats);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Chargement impossible.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRole(user: AdminUser) {
    const next = user.role === 'admin' ? 'user' : 'admin';
    setError('');
    try {
      await setRole(user.id, next);
      setStatus(
        next === 'admin'
          ? `${user.username} est maintenant administrateur.`
          : `${user.username} est maintenant utilisateur.`,
      );
      await reload();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Modification impossible.',
      );
    }
  }

  async function handleDelete(user: AdminUser) {
    setConfirmId(null);
    setError('');
    try {
      await deleteUser(user.id);
      setStatus(`Compte ${user.username} supprimé.`);
      await reload();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Suppression impossible.',
      );
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-8">
        <Logo />
        <Button
          type="button"
          variant="outline"
          className="h-10"
          onClick={() => {
            clearSession();
            navigate('/login', { replace: true });
          }}
        >
          <LogOut aria-hidden="true" />
          Se déconnecter
        </Button>
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight">Administration</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gestion des comptes et vue d'ensemble de la plateforme.
        </p>

        <p
          aria-live="polite"
          className="sr-only"
        >
          {status}
        </p>

        {stats && (
          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Comptes', value: stats.users },
              { label: 'Administrateurs', value: stats.admins },
              { label: 'Widgets', value: stats.widgets },
            ].map((tile) => (
              <div
                key={tile.label}
                className="rounded-xl border border-border bg-card p-4"
              >
                <dt className="text-xs tracking-wide text-muted-foreground uppercase">
                  {tile.label}
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{tile.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {stats && Object.keys(stats.widgets_by_service).length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Widgets par service :{' '}
            {Object.entries(stats.widgets_by_service)
              .map(([service, count]) => `${service} (${count})`)
              .join(', ')}
            .
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-6 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {isLoading ? (
          <p
            aria-live="polite"
            className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"
          >
            <LoaderCircle
              className="size-4 animate-spin"
              aria-hidden="true"
            />
            Chargement des comptes…
          </p>
        ) : (
          <div className="mt-8 overflow-x-auto rounded-xl border border-border">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Liste des comptes de la plateforme</caption>
              <thead>
                <tr className="border-b border-border bg-card">
                  <th
                    scope="col"
                    className="px-4 py-3 text-left font-medium"
                  >
                    Utilisateur
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left font-medium"
                  >
                    Email
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-left font-medium"
                  >
                    Rôle
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right font-medium"
                  >
                    Widgets
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right font-medium"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-border last:border-0"
                  >
                    <th
                      scope="row"
                      className="px-4 py-3 text-left font-medium"
                    >
                      {user.username}
                    </th>
                    <td className="px-4 py-3 text-muted-foreground">
                      {user.email ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      {user.role === 'admin' ? (
                        <Badge variant="secondary">
                          <ShieldCheck aria-hidden="true" />
                          Administrateur
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">Utilisateur</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{user.widgets}</td>
                    <td className="px-4 py-3">
                      <span className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleRole(user)}
                        >
                          <UserCog aria-hidden="true" />
                          {user.role === 'admin' ? 'Retirer admin' : 'Passer admin'}
                        </Button>
                        {confirmId === user.id ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void handleDelete(user)}
                            className="bg-destructive text-white hover:opacity-90"
                          >
                            Confirmer
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Supprimer le compte ${user.username}`}
                            onClick={() => setConfirmId(user.id)}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
