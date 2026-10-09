import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

import Logo from '../components/Logo';
import { RIOT_REGIONS } from '../api/riot';
import {
  listServices,
  startOAuth,
  subscribeRiot,
  unsubscribeService,
  type ServiceSubscription,
} from '../api/services';
import { listInstances } from '../api/widgetInstances';
import { SERVICES } from '../widgets/registry';

const ACCESS_HINT: Record<ServiceSubscription['access'], string> = {
  free: 'Inclus d’office, aucun compte nécessaire.',
  oauth: 'Nécessite de lier votre compte.',
  manual: 'Nécessite votre identifiant de joueur.',
};

async function fetchAll() {
  const [list, instances] = await Promise.all([listServices(), listInstances()]);
  const counts: Record<string, number> = {};
  for (const instance of instances) {
    counts[instance.service] = (counts[instance.service] ?? 0) + 1;
  }
  return { list, counts };
}

export default function Services() {
  const [services, setServices] = useState<ServiceSubscription[]>([]);
  const [widgetCounts, setWidgetCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<string | null>(null);
  const [riotId, setRiotId] = useState('');
  const [region, setRegion] = useState<string>(RIOT_REGIONS[0].value);

  async function reload() {
    const data = await fetchAll();
    setServices(data.list);
    setWidgetCounts(data.counts);
  }

  useEffect(() => {
    document.title = 'Mes services | Dashboard';
    fetchAll()
      .then((data) => {
        setServices(data.list);
        setWidgetCounts(data.counts);
      })
      .catch((failure: unknown) =>
        setError(failure instanceof Error ? failure.message : 'Chargement impossible.'),
      )
      .finally(() => setIsLoading(false));
  }, []);

  async function run(name: string, action: () => Promise<string | void>) {
    setBusy(name);
    setError('');
    setNotice('');
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Une erreur est survenue.');
    } finally {
      setBusy(null);
    }
  }

  function handleLink(service: ServiceSubscription) {
    void run(service.name, async () => {
      const authorizeUrl = await startOAuth(service.subscribe_url!);
      window.location.assign(authorizeUrl);
    });
  }

  function handleRiotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run('riot', async () => {
      await subscribeRiot(riotId.trim(), region);
      await reload();
      setFormOpen(null);
      return 'Abonnement à League of Legends enregistré.';
    });
  }

  function handleLeave(service: ServiceSubscription, title: string) {
    void run(service.name, async () => {
      const removed = await unsubscribeService(service.name);
      await reload();
      setConfirmLeave(null);
      return removed > 0
        ? `Désabonné de ${title} : ${removed} widget${removed > 1 ? 's' : ''} retiré${removed > 1 ? 's' : ''} du dashboard.`
        : `Désabonné de ${title}.`;
    });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-8">
        <Link
          to="/dashboard"
          className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <Logo />
        </Link>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft
            aria-hidden="true"
            className="size-4"
          />
          Retour au dashboard
        </Link>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight">Mes services</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Activez les services dont vous voulez afficher les widgets. Un service non
          activé reste indisponible dans le dashboard.
        </p>

        <p
          aria-live="polite"
          className="sr-only"
        >
          {notice}
        </p>
        {notice && (
          <p
            role="status"
            className="mt-6 rounded-lg border border-border bg-card p-3 text-sm"
          >
            {notice}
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

        {isLoading && (
          <p
            aria-live="polite"
            className="mt-10 flex items-center gap-2 text-sm text-muted-foreground"
          >
            <LoaderCircle
              className="size-4 animate-spin"
              aria-hidden="true"
            />
            Chargement de vos services…
          </p>
        )}

        <ul className="mt-8 grid gap-4">
          {services.map((service) => {
            const meta = SERVICES.find((entry) => entry.id === service.name);
            const title = meta?.title ?? service.name;
            const Icon = meta?.icon;
            const isBusy = busy === service.name;
            const widgetCount = widgetCounts[service.name] ?? 0;

            return (
              <li
                key={service.name}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {Icon && (
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"
                      >
                        <Icon className="size-5" />
                      </span>
                    )}
                    <div>
                      <h2 className="text-lg font-semibold">{title}</h2>
                      <p className="text-sm text-muted-foreground">{meta?.description}</p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      service.subscribed
                        ? 'border-transparent bg-accent text-accent-foreground'
                        : 'border-border text-muted-foreground'
                    }`}
                  >
                    {service.subscribed && (
                      <Check
                        aria-hidden="true"
                        className="size-3"
                      />
                    )}
                    {service.subscribed ? 'Activé' : 'Non activé'}
                  </span>
                </div>

                <p className="mt-4 text-sm text-muted-foreground">
                  {service.subscribed && service.account
                    ? `Compte : ${service.account}`
                    : ACCESS_HINT[service.access]}
                </p>

                {service.access === 'oauth' && !service.subscribed && (
                  <Button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleLink(service)}
                    className="mt-4 h-10"
                  >
                    {isBusy ? (
                      <LoaderCircle
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      `Lier mon compte ${title}`
                    )}
                  </Button>
                )}

                {service.access === 'manual' && formOpen !== service.name && (
                  <Button
                    type="button"
                    variant={service.subscribed ? 'outline' : 'default'}
                    onClick={() => {
                      setFormOpen(service.name);
                      setConfirmLeave(null);
                    }}
                    className="mt-4 mr-2 h-10"
                  >
                    {service.subscribed ? 'Changer de compte' : "S'abonner"}
                  </Button>
                )}

                {service.access === 'manual' && formOpen === service.name && (
                  <form
                    onSubmit={handleRiotSubmit}
                    className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                  >
                    <label className="grid gap-2 text-sm font-medium">
                      Riot ID
                      <Input
                        className="h-11"
                        placeholder="Ex : Pseudo#EUW"
                        value={riotId}
                        required
                        maxLength={50}
                        pattern=".+#.+"
                        title="Format Pseudo#TAG, tel qu'affiché dans le client League of Legends."
                        autoComplete="off"
                        onChange={(event) => setRiotId(event.target.value)}
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-medium">
                      Région
                      <NativeSelect
                        className="w-full [&_select]:h-11"
                        value={region}
                        onChange={(event) => setRegion(event.target.value)}
                      >
                        {RIOT_REGIONS.map((option) => (
                          <option
                            key={option.value}
                            value={option.value}
                          >
                            {option.label}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                    <span className="flex gap-2">
                      <Button
                        type="submit"
                        disabled={isBusy}
                        className="h-11"
                      >
                        {isBusy ? (
                          <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          'Valider'
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setFormOpen(null)}
                        className="h-11"
                      >
                        Annuler
                      </Button>
                    </span>
                  </form>
                )}

                {service.access !== 'free' &&
                  service.subscribed &&
                  confirmLeave !== service.name && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setConfirmLeave(service.name);
                        setFormOpen(null);
                      }}
                      className="mt-4 h-10"
                    >
                      Se désabonner
                    </Button>
                  )}

                {confirmLeave === service.name && (
                  <div
                    role="group"
                    aria-label={`Confirmer le désabonnement de ${title}`}
                    className="mt-4 rounded-lg border border-border p-3 text-sm"
                  >
                    <p>
                      {widgetCount > 0
                        ? widgetCount > 1
                          ? `Les ${widgetCount} widgets ${title} seront retirés de votre dashboard.`
                          : `Le widget ${title} sera retiré de votre dashboard.`
                        : `Vous pourrez vous réabonner à tout moment.`}
                      {service.access === 'oauth' &&
                        ' Votre compte sera aussi délié et l’accès révoqué.'}
                    </p>
                    <span className="mt-3 flex gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={isBusy}
                        onClick={() => handleLeave(service, title)}
                      >
                        {isBusy ? 'Désabonnement…' : 'Confirmer'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setConfirmLeave(null)}
                      >
                        Annuler
                      </Button>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
