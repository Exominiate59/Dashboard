import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  LogOut,
  Plus,
  RefreshCw,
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
  moveInstance,
  updateInstance,
  type WidgetInstance,
} from '../api/widgetInstances';
import { SERVICES, findWidgetType } from '../widgets/registry';

const REFRESH_RATE_OPTIONS = [
  { value: 30, label: '30 secondes' },
  { value: 60, label: '1 minute' },
  { value: 300, label: '5 minutes' },
  { value: 900, label: '15 minutes' },
  { value: 3600, label: '1 heure' },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem('username');

  const [instances, setInstances] = useState<WidgetInstance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [visible, setVisible] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SERVICES.map((service) => [service.id, true])),
  );
  const [activeId, setActiveId] = useState(SERVICES[0].id);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const [addOpen, setAddOpen] = useState(false);
  const [addService, setAddService] = useState(SERVICES[0].id);
  const [addWidget, setAddWidget] = useState(SERVICES[0].widgetTypes[0].key);
  const [addRefreshRate, setAddRefreshRate] = useState(300);
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const visibleServices = useMemo(
    () => SERVICES.filter((service) => visible[service.id]),
    [visible],
  );

  useEffect(() => {
    const elements = visibleServices
      .map((service) => sectionRefs.current[service.id])
      .filter((element): element is HTMLElement => element != null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const topMost = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (topMost) setActiveId(topMost.target.id.replace('section-', ''));
      },
      { rootMargin: '-15% 0px -70% 0px', threshold: 0 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [visibleServices, isLoading]);

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    navigate('/login', { replace: true });
  }

  function scrollToService(id: string) {
    sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toggleService(id: string) {
    setVisible((current) => ({ ...current, [id]: !current[id] }));
  }

  function instancesFor(serviceId: string) {
    return instances
      .filter((instance) => instance.service === serviceId)
      .sort((a, b) => a.position - b.position);
  }

  async function handleAddWidget() {
    setAddError('');
    setAddLoading(true);
    try {
      const created = await createInstance(addService, addWidget, addRefreshRate);
      setInstances((current) => [...current, created]);
      setVisible((current) => ({ ...current, [addService]: true }));
      setAddOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : "Impossible d'ajouter ce widget.");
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

  async function handleMove(instanceId: string, direction: 'up' | 'down') {
    const updatedGroup = await moveInstance(instanceId, direction);
    const service = updatedGroup[0]?.service;
    setInstances((current) => [
      ...current.filter((instance) => instance.service !== service),
      ...updatedGroup,
    ]);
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
    <div className="relative min-h-screen overflow-hidden bg-slate-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(ellipse_70%_60%_at_50%_-20%,var(--color-indigo-100),transparent)]"
      />

      <header className="sticky top-0 z-10 border-b border-slate-200/70 bg-white/70 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Logo />

          <nav
            aria-label="Accès rapide aux services"
            className="flex items-center gap-1 overflow-x-auto"
          >
            {SERVICES.map((service) => {
              const isVisible = visible[service.id];
              const isActive = isVisible && activeId === service.id;
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => scrollToService(service.id)}
                  disabled={!isVisible}
                  aria-label={`Aller à ${service.title}`}
                  aria-current={isActive ? 'true' : undefined}
                  title={service.title}
                  className={`flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-30 ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                  }`}
                >
                  <service.icon
                    aria-hidden="true"
                    className="size-5"
                  />
                </button>
              );
            })}
          </nav>

          <Button
            type="button"
            onClick={handleLogout}
            variant="outline"
            className="h-10 bg-white"
          >
            <LogOut aria-hidden="true" />
            Se déconnecter
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Bonjour, {username}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Ajoutez des widgets pour afficher des données en direct sur votre dashboard.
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
          <div className="mt-6 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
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
                  disabled={addLoading}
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
            {addError && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {addError}
              </p>
            )}
          </div>
        )}

        <div
          role="group"
          aria-label="Filtrer les services affichés"
          className="mt-6 flex flex-wrap gap-2"
        >
          {SERVICES.map((service) => {
            const isOn = visible[service.id];
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => toggleService(service.id)}
                aria-pressed={isOn}
                className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  isOn
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <service.icon
                  aria-hidden="true"
                  className="size-4"
                />
                {service.title}
              </button>
            );
          })}
        </div>

        {isLoading && (
          <p className="mt-10 flex items-center gap-2 text-sm text-slate-500">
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
            className="mt-10 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {loadError}
          </p>
        )}

        {!isLoading && !loadError && (
          <div className="mt-10 flex flex-col gap-12">
            {visibleServices.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
                Aucun service sélectionné. Activez-en un ci-dessus pour afficher vos widgets.
              </p>
            )}

            {visibleServices.map((service) => {
              const serviceInstances = instancesFor(service.id);
              return (
                <section
                  key={service.id}
                  id={`section-${service.id}`}
                  ref={(element) => {
                    sectionRefs.current[service.id] = element;
                  }}
                  aria-labelledby={`heading-${service.id}`}
                  className="scroll-mt-24"
                >
                  <div className="mb-4 flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <service.icon
                        aria-hidden="true"
                        className="size-5"
                      />
                    </span>
                    <div>
                      <h2
                        id={`heading-${service.id}`}
                        className="text-lg font-semibold tracking-tight text-slate-900"
                      >
                        {service.title}
                      </h2>
                      <p className="text-sm text-slate-500">{service.description}</p>
                    </div>
                  </div>

                  {serviceInstances.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-6 text-sm text-slate-500">
                      Aucun widget {service.title} pour l'instant — cliquez sur « Ajouter un
                      widget » ci-dessus.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 xl:grid-cols-3">
                      {serviceInstances.map((instance, index) => {
                        const widgetType = findWidgetType(instance.service, instance.widget);
                        if (!widgetType) return null;
                        const WidgetComponent = widgetType.component;
                        const isConfirming = confirmDeleteId === instance.id;
                        return (
                          <div
                            key={instance.id}
                            className="group relative"
                          >
                            <WidgetComponent
                              instanceId={instance.id}
                              initialConfig={instance.config}
                              refreshRate={instance.refresh_rate}
                              onSave={(config) => void handleSaveConfig(instance.id, config)}
                            />

                            <div
                              className={`absolute -top-3 right-3 z-10 flex items-center gap-0.5 rounded-full border border-slate-200 bg-white/95 p-1 shadow-md backdrop-blur-sm transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 ${
                                isConfirming
                                  ? '[@media(hover:hover)]:pointer-events-auto [@media(hover:hover)]:opacity-100'
                                  : '[@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-focus-within:pointer-events-auto'
                              }`}
                            >
                              {isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(instance.id)}
                                    className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                                  >
                                    Supprimer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    aria-label="Annuler la suppression"
                                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                  >
                                    <X className="size-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={index === 0}
                                    onClick={() => void handleMove(instance.id, 'up')}
                                    aria-label="Déplacer vers le haut"
                                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:pointer-events-none disabled:opacity-30"
                                  >
                                    <ChevronUp className="size-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={index === serviceInstances.length - 1}
                                    onClick={() => void handleMove(instance.id, 'down')}
                                    aria-label="Déplacer vers le bas"
                                    className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:pointer-events-none disabled:opacity-30"
                                  >
                                    <ChevronDown className="size-3.5" />
                                  </button>
                                  <span
                                    aria-hidden="true"
                                    className="mx-0.5 h-4 w-px bg-slate-200"
                                  />
                                  <span className="relative flex items-center">
                                    <RefreshCw
                                      aria-hidden="true"
                                      className="pointer-events-none absolute left-1.5 size-3 text-slate-400"
                                    />
                                    <NativeSelect
                                      aria-label="Fréquence de rafraîchissement"
                                      className="[&_select]:h-6 [&_select]:w-6 [&_select]:appearance-none [&_select]:border-none [&_select]:bg-transparent [&_select]:py-0 [&_select]:pr-0 [&_select]:pl-6 [&_select]:text-transparent [&_select]:shadow-none [&_svg]:hidden"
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
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className="mx-0.5 h-4 w-px bg-slate-200"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(instance.id)}
                                    aria-label="Supprimer ce widget"
                                    className="rounded-full p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
