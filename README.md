# Dashboard

Dashboard personnalisable : chaque utilisateur compose sa page avec les widgets de ses services (météo, League of Legends, marché, GitHub), les configure et les réorganise. Un Timer unique rafraîchit chaque widget selon sa fréquence.

## À quoi sert l'application

Les informations que l'on consulte chaque jour sont éparpillées : la météo sur un site, le
cours d'une crypto sur un autre, l'activité d'un dépôt GitHub sur un troisième. Ce
dashboard les rassemble sur une seule page, que chacun compose selon ses besoins.

Chaque utilisateur choisit ses services, ajoute les widgets qui l'intéressent, les
configure, les réorganise, et décide à quelle fréquence chacun se met à jour.

### Cas d'usage

- **Préparer sa journée.** Un widget météo sur sa ville et les prévisions à cinq jours,
  rafraîchis toutes les heures.
- **Suivre un projet de code.** Les derniers commits d'un dépôt, les pull requests
  ouvertes et les contributions de la semaine, après avoir lié son compte GitHub.
- **Garder un œil sur un marché.** Le cours d'une cryptomonnaie et son historique, avec un
  rafraîchissement toutes les 30 secondes, et un taux de change pour un voyage.
- **Suivre sa progression de joueur.** Son classement League of Legends, ses derniers
  matchs et ses champions les plus maîtrisés.
- **Comparer deux configurations.** Deux widgets météo côte à côte, une ville dans chacun,
  pour comparer d'un coup d'œil.
- **Administrer la plateforme.** Un compte administrateur consulte la liste des comptes,
  leur nombre de widgets, et supprime un compte avec toutes ses données.

## Services et widgets

| Service | Widgets | Clé ou compte | Détail |
|---|---|---|---|
| Météo | `city_temperature`, `forecast` | aucun | [Météo](#météo) |
| League of Legends | `rank`, `match_history`, `champion_mastery` | clé Riot (`RIOT_API_KEY`) | [League of Legends](#league-of-legends) |
| Marché | `crypto_price`, `price_history`, `exchange_rate` | aucun | [Marché](#marché) |
| GitHub | `repositories`, `repo_commits`, `contributions`, `languages`, `pull_requests` | **compte GitHub lié en OAuth 2.0** | [GitHub](#github) |

13 widgets utilisables dans le front, tous configurables. `GET /about.json` expose les services et leurs paramètres.

Services envisagés mais non réalisés : voir [Limites connues](#limites-connues).

## Technologies

- `front/` : React, TypeScript, Tailwind CSS, Vite.
- `back/` : Python, FastAPI, PyMongo.
- MongoDB 8.
- Docker Compose.

La comparaison des options envisagées pour chaque couche et la justification de ces choix
sont dans [docs/technologies.md](docs/technologies.md).

## Proof of concept

Le [PoC](poc/README.md) valide la pile sur un cas réduit : un composant React appelle une
API FastAPI, qui interroge Open-Meteo. Le widget est configurable et se rafraîchit tout
seul.

L'API, dans un terminal :

```sh
cd poc && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && uvicorn api:app --port 8001
```

Le front, dans un autre :

```sh
cd poc && npm install && npm run dev
```

Puis ouvrir http://localhost:5174.

## Installer Docker

### macOS

Avec Homebrew :

```sh
brew install --cask docker
```

Sans Homebrew : télécharger Docker Desktop sur https://www.docker.com/products/docker-desktop, ouvrir le `.dmg`, glisser Docker dans Applications, puis lancer l'application une fois pour terminer l'installation.

OrbStack est une alternative plus légère : https://orbstack.dev. Un seul des deux doit tourner à la fois.

### Linux (Ubuntu, Debian)

```sh
curl -fsSL https://get.docker.com | sh
```

```sh
sudo usermod -aG docker $USER
```

Fermer la session puis la rouvrir pour appliquer le groupe.

### Windows

Télécharger Docker Desktop sur https://www.docker.com/products/docker-desktop, l'installer, et activer WSL 2 si l'installateur le demande.

### Vérifier l'installation

```sh
docker --version
```

```sh
docker compose version
```

Les deux commandes doivent afficher un numéro de version. Docker doit être démarré avant de lancer le projet.

## Lancer le projet

```sh
cp .env.example .env
```

Générer une valeur et la coller après `JWT_SECRET=` dans `.env` :

```sh
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

`RIOT_API_KEY` est nécessaire pour les widgets League of Legends, à récupérer sur https://developer.riotgames.com. Une clé *Development* expire toutes les 24 heures ; une clé *Personal* (produit enregistré et approuvé sur le portail, usage privé) n'a pas d'expiration indiquée par Riot. Météo et Marché fonctionnent sans clé.

Pour le widget GitHub, créer une OAuth App et renseigner `GITHUB_CLIENT_ID` et `GITHUB_CLIENT_SECRET` (voir [GitHub](#github)). Sans eux, le reste du dashboard fonctionne et la connexion GitHub répond `503`.

Les variables sont lues à la création du conteneur : après avoir modifié `.env`, recréer le back avec `docker compose up -d --force-recreate backend`.

```sh
docker compose build
```

```sh
docker compose up -d
```

- Application : http://localhost:3000
- API (documentation) : http://localhost:8080/docs
- Services : http://localhost:8080/about.json
- État du back et de MongoDB : http://localhost:8080/api/health

Arrêter :

```sh
docker compose down
```

Après l'ajout d'une dépendance npm, reconstruire le conteneur du front avec son `node_modules` :

```sh
docker compose up -d --build -V frontend
```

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
cp .env.example .env
uvicorn app.main:app --reload --port 8080
```

Frontend :

```sh
cd front
npm install
npm run dev
```

## Organisation du back

- `app/api/routes/` : routes HTTP (`about.py`, `auth.py`, `health.py`, `weather.py`, `riot.py`, `market.py`, `github.py`, `widget_instances.py`).
- `app/core/` : configuration, sécurité (token JWT), chiffrement des jetons tiers (`crypto.py`), `state` OAuth signé (`oauth_state.py`) et cache court (`cache.py`).
- `app/db/` : connexion MongoDB.
- `app/models/` : modèles Pydantic.
- `app/services/<service>/` : client HTTP et définition des widgets, déclarés dans `registry.py`.
- `app/services/accounts.py` : comptes tiers liés à un utilisateur (collection `service_accounts`, jetons chiffrés).

## Organisation du front

- `src/pages/` : pages Login, Register et Dashboard.
- `src/widgets/` : un composant par service, et `registry.tsx` qui associe chaque widget déclaré par le back à son composant et à sa largeur dans la grille.
- `src/api/` : un module par service, plus `client.ts` qui ajoute le token aux requêtes.
- `src/lib/timer.ts` : un intervalle unique qui rafraîchit chaque widget selon sa fréquence.
- `src/lib/theme.ts` : thème clair ou sombre, retenu dans le navigateur.

## Authentification

- `POST /api/auth/register` : crée un compte (mot de passe haché avec Argon2).
- `POST /api/auth/login` : renvoie un token JWT et le nom d'utilisateur.
- `GET /api/auth/me` : renvoie l'utilisateur du token (`Authorization: Bearer <token>`).

Pour protéger une route, ajouter le paramètre `user: CurrentUser` (depuis `app.core.security`).
Pour la réserver aux administrateurs, utiliser `admin: CurrentAdmin`.

## Administration

Un compte administrateur est créé ou mis à jour **au démarrage du back**, à partir du
`.env` :

```
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@dashboard.fr
ADMIN_PASSWORD=unMotDePasseSolide
```

Laisser `ADMIN_EMAIL` ou `ADMIN_PASSWORD` vide ne crée aucun compte. L'email doit utiliser
un domaine réel : `.local`, `.test` et `.example` sont refusés par la validation.

Après connexion avec ces identifiants, un lien **Administration** apparaît dans la barre
latérale et donne accès à `/admin` : liste des comptes, nombre de widgets par compte,
services liés, passage d'un compte en administrateur, et suppression d'un compte avec ses
widgets et ses liaisons OAuth.

| Route | Rôle |
|---|---|
| `GET /api/admin/users` | liste des comptes |
| `PATCH /api/admin/users/{id}` | change le rôle (`user` ou `admin`) |
| `DELETE /api/admin/users/{id}` | supprime le compte et ses données |
| `GET /api/admin/stats` | nombre de comptes, d'administrateurs et de widgets |

Ces routes répondent **403** à un compte sans le rôle administrateur, et **409** si
l'administrateur tente de se supprimer ou de se rétrograder lui-même.

### Connexion avec GitHub ou Google

Sur les pages de connexion et d'inscription, un bouton « Continuer avec GitHub » ou « Continuer avec Google » apparaît pour chaque fournisseur configuré sur le serveur (`GET /api/auth/oauth/providers`). C'est une connexion au Dashboard, distincte de la liaison du compte GitHub pour les widgets (voir [GitHub](#github)).

**Configuration**

- GitHub : la même OAuth App et le même callback que pour les widgets (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`), il n'y a rien à ajouter. Le back distingue la connexion de la liaison des widgets grâce au `state`. `GITHUB_LOGIN_REDIRECT_URI` n'est utile que pour passer par une autre URL, à enregistrer alors sur l'application.
- Google : sur https://console.cloud.google.com, créer un projet, configurer l'écran de consentement OAuth (en mode « Testing », ajouter les comptes autorisés comme utilisateurs de test), puis créer des identifiants « ID client OAuth » de type « Application Web » avec l'URI de redirection `http://localhost:8080/api/auth/oauth/google/callback`. Renseigner `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` (et `GOOGLE_REDIRECT_URI` si l'adresse change).

**Flux**

1. Le bouton ouvre `GET /api/auth/oauth/{github|google}/start`, qui redirige vers le fournisseur.
2. Le fournisseur renvoie vers le callback (`GET /api/auth/oauth/google/callback` ; pour GitHub, `GET /api/github/oauth/callback`, partagé avec les widgets). Le back retrouve le compte lié à cette identité, ou en crée un, puis redirige vers `FRONTEND_URL/auth/callback?code=...`.
3. La page `/auth/callback` envoie ce code à `POST /api/auth/oauth/exchange` et reçoit le token du Dashboard.

Sécurité :
- Le `state` est un JWT signé de 10 minutes, propre à chaque fournisseur. Il est lié au navigateur par un cookie `HttpOnly` : un lien de retour envoyé à quelqu'un d'autre est refusé.
- Le token n'apparaît jamais dans une adresse : le code est à usage unique, valable 60 secondes et stocké haché.
- Le compte est identifié par l'identifiant du fournisseur, pas par l'email. Un email n'est retenu que s'il est vérifié par le fournisseur, et l'identité n'est jamais rattachée automatiquement à un compte existant portant le même email (l'inscription par mot de passe ne vérifie pas l'email : on laisserait sinon prendre le compte de quelqu'un d'autre). Dans ce cas, la page de connexion invite à utiliser le mot de passe.
- Un compte créé ainsi n'a pas de mot de passe. Le pseudo vient du fournisseur et reçoit un suffixe s'il est déjà pris.

Routes : `GET /api/auth/oauth/providers`, `GET /api/auth/oauth/{provider}/start`, `GET /api/auth/oauth/{provider}/callback`, `POST /api/auth/oauth/exchange`.

## Abonnement aux services

Un widget n'est utilisable que si son service est activé pour l'utilisateur. Chaque service a un mode d'abonnement :

| Mode | Services | S'abonner |
|---|---|---|
| `free` | météo, marché | rien à faire, disponible dès l'inscription |
| `oauth` | GitHub | lier son compte via OAuth 2.0 (`GET /api/github/oauth/login`) |
| `manual` | League of Legends | donner son Riot ID et sa région, vérifiés auprès de Riot |

- `GET /api/services` : les services et l'état de l'utilisateur connecté. Chaque entrée contient `name`, `access`, `subscribed`, `account` (login GitHub, ou Riot ID et région), `subscribed_at`, `subscribe_method` (`none`, `oauth` ou `form`) et `subscribe_url`.
- `POST /api/services/riot/subscription` avec `{"riot_id": "Pseudo#TAG", "region": "euw1"}` : abonne au service (`404` compte introuvable, `422` région ou Riot ID invalide, `502` clé Riot invalide). Refaire l'appel remplace le compte.
- `POST /api/services/github/subscription` répond `409` : GitHub se lie par OAuth, le front suit `subscribe_url`.
- `DELETE /api/services/{name}/subscription` : se désabonne (GitHub : le lien est révoqué chez GitHub). **Les widgets de ce service sont retirés du dashboard** et leur nombre est renvoyé (`removed_widgets`). `400` pour un service `free`.
- `POST /api/widget-instances` répond `403` si le service n'est pas activé : « Abonnez-vous à ce service avant d'ajouter ses widgets. »

Côté interface, la page `/services` (« Mes services », lien dans le menu du dashboard) liste les services avec leur état : lier le compte GitHub, s'abonner à League of Legends avec son Riot ID et sa région, ou se désabonner après confirmation. Dans « Ajouter un widget », les services non activés sont marqués « (non activé) », le bouton d'ajout est désactivé et un lien mène vers « Mes services ».

Au démarrage, les utilisateurs qui avaient déjà des widgets Riot sont abonnés automatiquement, à partir du Riot ID de ces widgets. `GET /about.json` ne change pas : le mode d'abonnement n'y figure pas.

## Widgets

- `GET /api/widget-instances` : widgets de l'utilisateur connecté, triés par position.
- `POST /api/widget-instances` : ajoute un widget (`service`, `widget`, `config`, `refresh_rate`).
- `PATCH /api/widget-instances/{id}` : modifie la configuration ou la fréquence de rafraîchissement.
- `DELETE /api/widget-instances/{id}` : supprime le widget.
- `POST /api/widget-instances/reorder` : enregistre l'ordre après un glisser-déposer (`ids`).

Toutes ces routes exigent le token et filtrent sur l'utilisateur : un widget appartenant à quelqu'un d'autre renvoie 404.

`config` n'accepte que les paramètres déclarés par le widget dans `/about.json`. `refresh_rate` est en secondes (300 par défaut, de 10 à 86 400).

## Météo

- `GET /api/weather/locations?q=Lille` : recherche des villes et renvoie les propositions.
- `GET /api/weather/current?city=Lille&location_id=2998324&units=celsius` : météo de la ville sélectionnée.
- `GET /api/weather/forecast?city=Lille&days=5&units=celsius` : prévisions sur 1 à 7 jours.

Widgets déclarés : `city_temperature` (`city`, `units`), `forecast` (`city`, `days`, `units`).

Données Open-Meteo, sans clé. La couleur de la carte suit le code météo WMO : ambre pour un ciel clair, bleu pour un ciel nuageux, gris pour le brouillard, bleu profond pour la pluie, cyan pour la neige, violet pour l'orage.

Le fonctionnement détaillé est expliqué dans [la documentation météo](docs/meteo.md).

## League of Legends

Données Riot Games, clé obligatoire dans `RIOT_API_KEY`. Les noms de champions et les images proviennent de Data Dragon, sans clé.

- `GET /api/riot/rank?riot_id=Pseudo%23TAG&region=euw1` : classements Solo/Duo et Flex.
- `GET /api/riot/matches?riot_id=Pseudo%23TAG&region=euw1&count=5` : derniers matchs.
- `GET /api/riot/mastery?riot_id=Pseudo%23TAG&region=euw1&count=5` : champions les plus maîtrisés.

Widgets déclarés : `rank` (`riot_id`, `region`), `match_history` (`riot_id`, `region`, `count`), `champion_mastery` (`riot_id`, `region`, `count`).

Le joueur est identifié par son Riot ID saisi dans le widget : aucun compte Riot n'est lié (voir [Limites connues](#limites-connues)).

La carte reprend la couleur du palier : brun pour Bronze, argent pour Silver, doré pour Gold, et ainsi de suite jusqu'à Challenger.

## Marché

Cryptomonnaies via l'API publique de Binance (données de marché) et taux de change via Frankfurter (BCE), sans clé. Devises acceptées pour les cryptos : `EUR`, `USD`, `GBP`. Chaque réponse contient `fetched_at`.

- `GET /api/market/assets?q=bt&currency=EUR` : recherche d'actifs (propositions pour la saisie).
- `GET /api/market/quote?symbol=BTC&currency=EUR` : prix, variation sur 24 h, plus haut, plus bas et volume.
- `GET /api/market/history?symbol=BTC&currency=EUR&range=1d|7d|30d|1y` : historique des prix (`points`), variation et extrêmes de la période.
- `GET /api/market/exchange-rate?base=EUR&target=USD` : taux de change, taux précédent et variation (mis à jour une fois par jour ouvré).

Widgets déclarés : `crypto_price` (`symbol`, `currency`), `price_history` (`symbol`, `currency`, `range`), `exchange_rate` (`base`, `target`).

La carte passe au vert quand la variation est positive, au rouge quand elle est négative.

Les cryptos sont cotées 24 h/24 : leur prix change à chaque rafraîchissement, ce qui permet de vérifier le Timer. Les actions ne sont pas proposées : les API gratuites sans clé (Yahoo Finance, Stooq) bloquent les requêtes serveur.

## GitHub

Connexion OAuth 2.0 : l'utilisateur lie son compte GitHub à son compte du Dashboard, puis les widgets affichent ses propres données publiques (scope `read:user`).

### Configuration

1. Créer une OAuth App sur https://github.com/settings/developers (« New OAuth App ») avec `Homepage URL` = `http://localhost:3000` et `Authorization callback URL` = `http://localhost:8080/api/github/oauth/callback`.
2. Générer un secret (« Generate a new client secret ») et renseigner dans le `.env` (jamais dans `.env.example`) : `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, et si besoin `GITHUB_REDIRECT_URI` / `FRONTEND_URL`.
3. `docker compose up -d --build backend` (reconstruit l'image avec la dépendance `cryptography`, utilisée pour chiffrer les jetons), puis `docker compose up -d --force-recreate backend` après toute modification de `.env`.

Tout compte GitHub peut se connecter, sans limite de comptes.

### Flux

1. Le front appelle `GET /api/github/oauth/login` (avec le token du Dashboard) et redirige le navigateur vers `authorize_url`.
2. GitHub renvoie vers `GET /api/github/oauth/callback`. Le paramètre `state` est un JWT signé de 10 minutes, lié à l'utilisateur et distinct du token de connexion.
3. Le back échange le code, stocke le jeton **chiffré** (Fernet, clé dérivée de `JWT_SECRET`) et redirige vers `FRONTEND_URL/dashboard?github=connected` (ou `denied`, `error`).

Les jetons des OAuth Apps GitHub n'expirent pas : si GitHub répond `401` (accès révoqué depuis les paramètres GitHub), le compte est délié et les routes répondent `403`.

### Routes

- `GET /api/github/oauth/login` : renvoie `authorize_url` (`503` si l'application GitHub n'est pas configurée).
- `GET /api/github/connection` : `connected`, `login`, `name`, `picture`, `connected_at`.
- `DELETE /api/github/connection` : révoque l'autorisation chez GitHub et supprime le jeton.
- `GET /api/github/repositories?limit=5&sort=pushed|stars` : dépôts publics du compte.
- `GET /api/github/commits?repo=owner/name&limit=5` : derniers commits d'un dépôt public.
- `GET /api/github/contributions?weeks=12` : contributions par semaine (`weeks` de 1 à 52).
- `GET /api/github/languages?limit=5` : langages les plus utilisés (par dépôt, forks exclus).
- `GET /api/github/pull-requests?state=open|closed|merged&limit=5` : pull requests ouvertes par le compte.

Erreurs : `403` compte non connecté ou accès expiré, `404` dépôt introuvable ou privé, `429` limite de requêtes GitHub atteinte, `502` GitHub indisponible.

Widgets déclarés : `repositories` (`limit`, `sort`), `repo_commits` (`repo`, `limit`), `contributions` (`weeks`), `languages` (`limit`), `pull_requests` (`state`, `limit`).

Les réponses sont mises en cache 60 s par utilisateur, pour ménager la limite de 5000 requêtes par heure du jeton.

## Limites connues

- **OAuth 2.0 : GitHub uniquement.** C'est le seul service avec compte lié. Les autres lisent des données publiques, sans compte.
- **Deezer, abandonné.** Deezer n'accepte plus la création d'applications : aucun OAuth possible, le service a été retiré.
- **Strava, abandonné.** L'API est réservée aux abonnés.
- **Steam, non réalisé.** Steam utilise OpenID 2.0, pas OAuth 2.0.
- **Riot : pas d'OAuth.** Le Riot Sign On (OAuth) est réservé aux applications avec une clé de production approuvée par Riot ; le widget lit donc le Riot ID saisi.
- **Marché : pas d'actions.** Les API gratuites sans clé bloquent les requêtes serveur.
- **Inscription non confirmée par email.** Le sujet demande que l'utilisateur confirme son inscription avant d'accéder à la plateforme. Les comptes créés via GitHub ou Google sont validés par le fournisseur, mais un compte créé par email et mot de passe est utilisable immédiatement, sans lien de confirmation.

## Accessibilité

- Lien d'évitement « Aller au contenu » au premier appui sur Tab.
- Chaque widget se déplace au clavier : atteindre sa poignée avec Tab, puis utiliser les flèches. Le changement de position est annoncé dans une zone `aria-live`.
- Boutons et champs porteurs d'un libellé explicite, états `aria-pressed`, `aria-expanded` et `aria-current` sur les contrôles concernés.
- Contour de focus visible sur tous les éléments interactifs, y compris les cartes colorées.
- Messages d'erreur annoncés avec `role="alert"`, chargements avec `aria-live="polite"`.
- Thème clair et thème sombre, chacun avec sa propre palette. Les contrastes du dashboard ont été mesurés dans les deux thèmes : tous atteignent le niveau AA (4,5:1, ou 3:1 pour les grands titres).
- Animations désactivées quand le système demande une réduction des mouvements.
- Responsive vérifié à 375 px et 768 px : aucun débordement horizontal, la grille passe de 12 à 6 puis à 1 colonne, et la barre latérale devient un en-tête avec des pastilles de service.

## Vérifications

```sh
cd back && .venv/bin/ruff check app
```

```sh
cd front && npm run build && npm run lint
```
