# Dashboard

Dashboard personnalisable : trois services (météo, Steam, Deezer) et leurs widgets configurables.

## Technologies

- `front/` : React, TypeScript, Tailwind CSS, Vite.
- `back/` : Python, FastAPI, PyMongo.
- MongoDB 8.
- Docker Compose.

## Lancer avec Docker

```sh
cp .env.example .env
```

Remplir `JWT_SECRET` dans `.env` :

```sh
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

```sh
docker compose build
docker compose up -d
```

- Application : http://localhost:3000
- API (documentation) : http://localhost:8080/docs
- Services : http://localhost:8080/about.json
- État du back et de MongoDB : http://localhost:8080/api/health

## Développement local

MongoDB seul :

```sh
docker compose up -d mongo
```

Backend :

```sh
cd back
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env   # puis remplir JWT_SECRET
uvicorn app.main:app --reload --port 8080
```

Frontend :

```sh
cd front
npm install
npm run dev
```

## Organisation du back

- `app/api/routes/` : routes HTTP (`about.py`, `auth.py`, `health.py`).
- `app/core/` : configuration et sécurité (token JWT).
- `app/db/` : connexion MongoDB.
- `app/models/` : modèles Pydantic.
- `app/services/<service>/` : définition des widgets de chaque service, déclarés dans `registry.py`.

## Authentification

- `POST /api/auth/register` : crée un compte (mot de passe haché avec Argon2).
- `POST /api/auth/login` : renvoie un token JWT et le nom d'utilisateur.
- `GET /api/auth/me` : renvoie l'utilisateur du token (`Authorization: Bearer <token>`).

Pour protéger une route, ajouter le paramètre `user: CurrentUser` (depuis `app.core.security`).

## Météo

- `GET /api/weather/locations?q=Lille` : recherche des villes et renvoie les propositions.
- `GET /api/weather/current?city=Lille&location_id=2998324&units=celsius` : récupère la météo de la ville sélectionnée.

Le widget permet de choisir une ville, d'afficher sa météo, puis de rouvrir les paramètres au clic.

Le fonctionnement détaillé est expliqué dans [la documentation météo](docs/meteo.md).

## Deezer

API publique de Deezer, sans clé ni compte. Chaque réponse contient `fetched_at` (heure serveur de la récupération).

- `GET /api/deezer/artists?q=daft` : recherche d'artistes (propositions pour la saisie).
- `GET /api/deezer/playlist?playlist_id=3155776842&limit=10` : titres d'une playlist. `playlist_id` accepte un identifiant ou un lien Deezer complet.
- `GET /api/deezer/artist-top?artist=daft punk&limit=10` : titres les plus populaires d'un artiste.
- `GET /api/deezer/chart?kind=tracks|albums|artists&limit=10` : classement mondial.

Widgets déclarés : `top_tracks` (`playlist_id`, `limit`), `chart` (`kind`, `limit`), `artist_top` (`artist`, `limit`).

## Vérifications

```sh
cd back && .venv/bin/ruff check app
cd front && npm run build && npm run lint
```

## Marché

Cryptomonnaies via l'API publique de Binance (données de marché) et taux de change via Frankfurter (BCE), sans clé. Devises acceptées pour les cryptos : `EUR`, `USD`, `GBP`. Chaque réponse contient `fetched_at`.

- `GET /api/market/assets?q=bt&currency=EUR` : recherche d'actifs (propositions pour la saisie).
- `GET /api/market/quote?symbol=BTC&currency=EUR` : prix, variation sur 24 h, plus haut, plus bas et volume.
- `GET /api/market/history?symbol=BTC&currency=EUR&range=1d|7d|30d|1y` : historique des prix (`points`), variation et extrêmes de la période.
- `GET /api/market/exchange-rate?base=EUR&target=USD` : taux de change, taux précédent et variation (mis à jour une fois par jour ouvré).

Widgets déclarés : `crypto_price` (`symbol`, `currency`), `price_history` (`symbol`, `currency`, `range`), `exchange_rate` (`base`, `target`).

Les cryptos sont cotées 24 h/24 : leur prix change à chaque rafraîchissement, ce qui permet de vérifier le Timer. Les actions ne sont pas proposées : les API gratuites sans clé (Yahoo Finance, Stooq) bloquent les requêtes serveur.
