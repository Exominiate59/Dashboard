import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  GripVertical,
  Layers,
  LoaderCircle,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';

import Logo from '../components/Logo';
import {
  createInstance,
  deleteInstance,
  listInstances,
  reorderInstances,
  updateInstance,
  type WidgetInstance,
} from '../api/widgetInstances';
import { listServices, type ServiceSubscription } from '../api/services';
import { clearSession } from '../lib/session';
import { applyTheme, getStoredTheme, type Theme } from '../lib/theme';
import { SERVICES, findWidgetType } from '../widgets/registry';

const REFRESH_RATE_OPTIONS = [
  { value: 30, label: '30 s' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
  { value: 900, label: '15 min' },
  { value: 3600, label: '1 h' },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem('username');

  const [instances, setInstances] = useState<WidgetInstance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [theme, setTheme] = useState<Theme>(getStoredTheme);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [subscriptions, setSubscriptions] = useState<Record<string, ServiceSubscription>>(
    {},
  );

  const [addOpen, setAddOpen] = useState(false);
  const [addService, setAddService] = useState(SERVICES[0].id);
  const [addWidget, setAddWidget] = useState(SERVICES[0].widgetTypes[0].key);
  const [addRefreshRate, setAddRefreshRate] = useState(300);
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [githubNotice, setGithubNotice] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const moveHintId = useId();

  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const status = searchParams.get('github');
    if (!status) return;

    setGithubNotice(
      status === 'connected'
        ? 'Compte GitHub connecté. Vos widgets GitHub affichent maintenant vos données.'
        : status === 'denied'
          ? 'Connexion GitHub refusée. Les widgets GitHub restent vides.'
          : 'La connexion GitHub a échoué. Vérifiez la configuration du serveur.',
    );
    searchParams.delete('github');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!username) return;
    (async () => {
      try {
        setInstances(await listInstances());
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : 'Impossible de charger vos widgets.',
        );
      } finally {
        setIsLoading(false);
      }
    })();
  }, [username]);

  // Which services the user has activated (all of them until the list is loaded).
  useEffect(() => {
    if (!username) return;
    listServices()
      .then((list) =>
        setSubscriptions(
          Object.fromEntries(list.map((service) => [service.name, service])),
        ),
      )
      .catch(() => {});
  }, [username]);

  const isActive = (serviceId: string) => subscriptions[serviceId]?.subscribed ?? true;

  const ordered = useMemo(
    () => [...instances].sort((a, b) => a.position - b.position),
    [instances],
  );
  const visibleInstances = useMemo(
    () => ordered.filter((instance) => !hidden[instance.service]),
    [ordered, hidden],
  );

  function countFor(serviceId: string) {
    return instances.filter((instance) => instance.service === serviceId).length;
  }

  async function moveByKeyboard(instanceId: string, offset: number) {
    const next = [...ordered];
    const from = next.findIndex((instance) => instance.id === instanceId);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= next.length) return;

    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const reindexed = next.map((instance, index) => ({ ...instance, position: index }));
    setInstances(reindexed);
    setStatusMessage(`${moved.widget} déplacé en position ${to + 1} sur ${next.length}.`);

    try {
      await reorderInstances(reindexed.map((instance) => instance.id));
    } catch {
      setLoadError("Le nouvel ordre n'a pas pu être enregistré.");
    }
  }

  function handleLogout() {
    clearSession();
    navigate('/login', { replace: true });
  }

  async function handleAddWidget() {
    setAddError('');
    setAddLoading(true);
    try {
      const created = await createInstance(addService, addWidget, addRefreshRate);
      setInstances((current) => [...current, created]);
      setHidden((current) => ({ ...current, [addService]: false }));
      setAddOpen(false);
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : "Impossible d'ajouter ce widget.",
      );
    } finally {
      setAddLoading(false);
    }
  }

  async function handleSaveConfig(instanceId: string, config: Record<string, string>) {
    const updated = await updateInstance(instanceId, { config });
    setInstances((current) =>
      current.map((instance) => (instance.id === instanceId ? updated : instance)),
    );
  }

  async function handleRefreshRateChange(instanceId: string, refreshRate: number) {
    const updated = await updateInstance(instanceId, { refresh_rate: refreshRate });
    setInstances((current) =>
      current.map((instance) => (instance.id === instanceId ? updated : instance)),
    );
  }

  async function handleDelete(instanceId: string) {
    setConfirmDeleteId(null);
    await deleteInstance(instanceId);
    setInstances((current) => current.filter((instance) => instance.id !== instanceId));
  }

  function handleDrop(targetId: string) {
    const sourceId = dragId;
    setDragId(null);
    setDropId(null);
    if (!sourceId || sourceId === targetId) return;

    const next = [...ordered];
    const from = next.findIndex((instance) => instance.id === sourceId);
    const to = next.findIndex((instance) => instance.id === targetId);
    if (from < 0 || to < 0) return;

    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const reindexed = next.map((instance, index) => ({ ...instance, position: index }));
    setInstances(reindexed);

    void reorderInstances(reindexed.map((instance) => instance.id)).catch(() =>
      setLoadError("Le nouvel ordre n'a pas pu être enregistré."),
    );
  }

  if (!username) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  const selectedServiceMeta = SERVICES.find((service) => service.id === addService)!;

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Aller au contenu
      </a>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-sidebar px-4 py-6 lg:flex">
        <Logo />

        <nav
          aria-label="Services"
          className="mt-8 flex flex-1 flex-col gap-1"
        >
          <p className="px-3 pb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Services
          </p>
          {SERVICES.map((service) => {
            const isOn = !hidden[service.id];
            return (
              <button
                key={service.id}
                type="button"
                onClick={() =>
                  setHidden((current) => ({ ...current, [service.id]: isOn }))
                }
                aria-pressed={isOn}
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isOn
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/60'
                }`}
              >
                <span className="flex items-center gap-2">
                  <service.icon
                    aria-hidden="true"
                    className="size-4"
                  />
                  {service.title}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {countFor(service.id)}
                </span>
              </button>
            );
          })}
        </nav>

        <Link
          to="/services"
          className="mb-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Layers
            aria-hidden="true"
            className="size-4"
          />
          Mes services
        </Link>

        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {theme === 'dark' ? (
            <Sun
              aria-hidden="true"
              className="size-4"
            />
          ) : (
            <Moon
              aria-hidden="true"
              className="size-4"
            />
          )}
          {theme === 'dark' ? 'Thème clair' : 'Thème sombre'}
        </button>

        <div className="flex items-center gap-3 border-t border-border pt-4">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold uppercase"
          >
            {username.slice(0, 1)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{username}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 lg:hidden">
          <Logo />
          <span className="flex items-center gap-2">
            <Link
              to="/services"
              aria-label="Mes services"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Layers
                aria-hidden="true"
                className="size-4"
              />
            </Link>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={theme === 'dark' ? 'Thème clair' : 'Thème sombre'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? (
                <Sun aria-hidden="true" />
              ) : (
                <Moon aria-hidden="true" />
              )}
            </Button>
            <Button
              type="button"
              onClick={handleLogout}
              variant="outline"
              size="icon"
              aria-label="Se déconnecter"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </span>
        </header>

        <nav
          aria-label="Filtrer les widgets par service"
          className="flex gap-2 overflow-x-auto border-b border-border px-5 py-3 lg:hidden"
        >
          {SERVICES.map((service) => {
            const isOn = !hidden[service.id];
            return (
              <button
                key={service.id}
                type="button"
                onClick={() =>
                  setHidden((current) => ({ ...current, [service.id]: isOn }))
                }
                aria-pressed={isOn}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  isOn
                    ? 'border-transparent bg-accent text-accent-foreground'
                    : 'border-border text-muted-foreground hover:bg-accent/60'
                }`}
              >
                <service.icon
                  aria-hidden="true"
                  className="size-4"
                />
                {service.title}
                <span className="text-xs tabular-nums opacity-70">
                  {countFor(service.id)}
                </span>
              </button>
            );
          })}
        </nav>

        <main
          id="contenu"
          className="w-full px-5 py-8 sm:px-8"
        >
          <p
            id={moveHintId}
            className="sr-only"
          >
            Utilisez les flèches du clavier pour déplacer ce widget, ou glissez-le à la
            souris.
          </p>
          <p
            aria-live="polite"
            className="sr-only"
          >
            {statusMessage}
          </p>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Bonjour, {username}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {instances.length} widget{instances.length > 1 ? 's' : ''} · glissez la
                poignée d'un widget pour le déplacer
              </p>
            </div>
            <Button
              type="button"
              onClick={() => setAddOpen((open) => !open)}
              className="h-10"
            >
              <Plus aria-hidden="true" />
              Ajouter un widget
            </Button>
          </div>

          {addOpen && (
            <div className="mt-6 rounded-2xl border border-border bg-card p-5">
              <div className="grid gap-4 sm:grid-cols-4">
                <label className="grid gap-2 text-sm font-medium">
                  Service
                  <NativeSelect
                    className="w-full [&_select]:h-11"
                    value={addService}
                    onChange={(event) => {
                      setAddService(event.target.value);
                      const firstWidget = SERVICES.find(
                        (service) => service.id === event.target.value,
                      )?.widgetTypes[0];
                      if (firstWidget) setAddWidget(firstWidget.key);
                    }}
                  >
                    {SERVICES.map((service) => (
                      <option
                        key={service.id}
                        value={service.id}
                      >
                        {service.title}
                        {isActive(service.id) ? '' : ' (non activé)'}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Widget
                  <NativeSelect
                    className="w-full [&_select]:h-11"
                    value={addWidget}
                    onChange={(event) => setAddWidget(event.target.value)}
                  >
                    {selectedServiceMeta.widgetTypes.map((widgetType) => (
                      <option
                        key={widgetType.key}
                        value={widgetType.key}
                      >
                        {widgetType.label}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <label className="grid gap-2 text-sm font-medium">
                  Rafraîchissement
                  <NativeSelect
                    className="w-full [&_select]:h-11"
                    value={addRefreshRate}
                    onChange={(event) => setAddRefreshRate(Number(event.target.value))}
                  >
                    {REFRESH_RATE_OPTIONS.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="flex items-end">
                  <Button
                    type="button"
                    disabled={addLoading || !isActive(addService)}
                    onClick={() => void handleAddWidget()}
                    className="h-11 w-full"
                  >
                    {addLoading ? (
                      <LoaderCircle
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      'Ajouter'
                    )}
                  </Button>
                </div>
              </div>
              {!isActive(addService) && (
                <p
                  role="status"
                  className="mt-3 rounded-lg border border-border p-3 text-sm"
                >
                  {selectedServiceMeta.title} n'est pas activé pour votre compte.{' '}
                  <Link
                    to="/services"
                    className="text-link"
                  >
                    Activez-le dans Mes services
                  </Link>{' '}
                  pour ajouter ses widgets.
                </p>
              )}
              {addError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {addError}
                </p>
              )}
            </div>
          )}

          {githubNotice && (
            <p
              role="status"
              className="mt-6 flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-3 text-sm"
            >
              {githubNotice}
              <button
                type="button"
                onClick={() => setGithubNotice('')}
                aria-label="Fermer le message"
                className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <X className="size-4" />
              </button>
            </p>
          )}

          {isLoading && (
            <p
              aria-live="polite"
              className="mt-10 flex items-center gap-2 text-sm text-muted-foreground"
            >
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              Chargement de vos widgets…
            </p>
          )}

          {loadError && (
            <p
              role="alert"
              className="mt-6 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              {loadError}
            </p>
          )}

          {!isLoading && visibleInstances.length === 0 && (
            <p className="mt-10 rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Aucun widget affiché. Ajoutez-en un, ou réactivez un service dans la barre
              latérale.
            </p>
          )}

          {!isLoading && visibleInstances.length > 0 && (
            <div className="widget-grid mt-8">
              {visibleInstances.map((instance) => {
                const widgetType = findWidgetType(instance.service, instance.widget);
                if (!widgetType) return null;
                const WidgetComponent = widgetType.component;

                return (
                  <section
                    key={instance.id}
                    aria-label={widgetType.label}
                    onDragOver={(event) => {
                      if (!dragId || dragId === instance.id) return;
                      event.preventDefault();
                      setDropId(instance.id);
                    }}
                    onDragLeave={() =>
                      setDropId((current) => (current === instance.id ? null : current))
                    }
                    onDrop={(event) => {
                      event.preventDefault();
                      handleDrop(instance.id);
                    }}
                    style={
                      {
                        '--span': widgetType.width,
                        '--span-md': Math.min(6, Math.ceil(widgetType.width / 2)),
                      } as CSSProperties
                    }
                    className={`group relative min-w-0 rounded-[2rem] ${
                      dropId === instance.id
                        ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                        : ''
                    } ${dragId === instance.id ? 'opacity-40' : ''}`}
                  >
                    <span className="absolute top-2 right-2 z-10 flex items-center gap-1 rounded-full bg-background/85 p-1 opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <button
                        type="button"
                        draggable
                        onDragStart={(event) => {
                          setDragId(instance.id);
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', instance.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setDropId(null);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                            event.preventDefault();
                            void moveByKeyboard(instance.id, -1);
                          }
                          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                            event.preventDefault();
                            void moveByKeyboard(instance.id, 1);
                          }
                        }}
                        aria-label={`Déplacer ${widgetType.label}, position ${
                          visibleInstances.findIndex(
                            (entry) => entry.id === instance.id,
                          ) + 1
                        } sur ${visibleInstances.length}`}
                        aria-describedby={moveHintId}
                        className="cursor-grab rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
                      >
                        <GripVertical className="size-4" />
                      </button>

                      {settingsId !== instance.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsId(instance.id);
                            setConfirmDeleteId(null);
                          }}
                          aria-label={`Réglages de ${widgetType.label}`}
                          aria-expanded={false}
                          className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <MoreHorizontal className="size-4" />
                        </button>
                      ) : (
                        <>
                          <NativeSelect
                            aria-label="Fréquence de rafraîchissement"
                            className="[&_select]:h-7 [&_select]:py-0 [&_select]:text-xs"
                            value={instance.refresh_rate}
                            onChange={(event) =>
                              void handleRefreshRateChange(
                                instance.id,
                                Number(event.target.value),
                              )
                            }
                          >
                            {REFRESH_RATE_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </NativeSelect>

                          {confirmDeleteId === instance.id ? (
                            <button
                              type="button"
                              onClick={() => void handleDelete(instance.id)}
                              className="rounded-full bg-destructive px-2 py-1 text-xs font-medium text-white"
                            >
                              Confirmer
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(instance.id)}
                              aria-label="Supprimer ce widget"
                              className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setSettingsId(null);
                              setConfirmDeleteId(null);
                            }}
                            aria-label="Fermer les réglages"
                            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            <X className="size-4" />
                          </button>
                        </>
                      )}
                    </span>

                    <WidgetComponent
                      instanceId={instance.id}
                      initialConfig={instance.config}
                      refreshRate={instance.refresh_rate}
                      onSave={(config) => void handleSaveConfig(instance.id, config)}
                    />
                  </section>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
