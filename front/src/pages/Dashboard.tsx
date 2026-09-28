import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { CloudSun, Gamepad2, LogOut, type LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';

import Logo from '../components/Logo';
import ForecastWidget from '../widgets/ForecastWidget';
import RiotMasteryWidget from '../widgets/RiotMasteryWidget';
import RiotMatchHistoryWidget from '../widgets/RiotMatchHistoryWidget';
import RiotRankWidget from '../widgets/RiotRankWidget';
import WeatherWidget from '../widgets/WeatherWidget';

type Service = {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  widgets: ComponentType[];
};

const SERVICES: Service[] = [
  {
    id: 'weather',
    icon: CloudSun,
    title: 'Météo',
    description: 'Température et prévisions pour la ville de votre choix.',
    widgets: [WeatherWidget, ForecastWidget],
  },
  {
    id: 'riot',
    icon: Gamepad2,
    title: 'League of Legends',
    description: 'Classement, historique de matchs et maîtrise des champions.',
    widgets: [RiotRankWidget, RiotMatchHistoryWidget, RiotMasteryWidget],
  },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem('username');

  const [visible, setVisible] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SERVICES.map((service) => [service.id, true])),
  );
  const [activeId, setActiveId] = useState(SERVICES[0].id);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const visibleServices = useMemo(
    () => SERVICES.filter((service) => visible[service.id]),
    [visible],
  );

  useEffect(() => {
    const elements = visibleServices
      .map((service) => sectionRefs.current[service.id])
      .filter((element): element is HTMLElement => element !== null);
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
  }, [visibleServices]);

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

  if (!username) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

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
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Bonjour, {username}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Voici vos widgets. Configurez-en un pour afficher des données en direct sur votre
          dashboard.
        </p>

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

        <div className="mt-10 flex flex-col gap-12">
          {visibleServices.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">
              Aucun service sélectionné. Activez-en un ci-dessus pour afficher vos widgets.
            </p>
          )}

          {visibleServices.map((service) => (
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
              <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {service.widgets.map((Widget, index) => (
                  <Widget key={index} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
