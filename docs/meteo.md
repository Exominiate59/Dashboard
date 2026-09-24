# Fonctionnement du widget météo

## Objectif

Permettre à une personne de rechercher une ville, de choisir une proposition et d'afficher sa météo actuelle dans le dashboard. Un clic sur le widget ouvre ses paramètres pour changer la ville ou l'unité de température.

## Organisation des fichiers

- `back/app/models/weather.py` définit les données des villes et de la météo avec Pydantic.
- `back/app/services/weather/client.py` appelle Open-Meteo avec `httpx`.
- `back/app/api/routes/weather.py` expose les routes utilisées par le frontend.
- `back/app/main.py` enregistre le routeur météo dans FastAPI.
- `front/src/api/weather.ts` contient les types TypeScript et les appels au backend avec `fetch`.
- `front/src/widgets/WeatherWidget.tsx` gère la recherche, les paramètres et l'affichage.
- `front/src/pages/Dashboard.tsx` intègre le composant `WeatherWidget`.

## Étape 1 : rechercher une ville

La personne saisit au moins deux caractères dans le champ de recherche. React attend 300 millisecondes après la dernière saisie avant d'envoyer la requête. Cela évite de faire un appel à chaque touche.

Exemple de requête vers notre backend :

```http
GET /api/weather/locations?q=Lille
```

FastAPI appelle le service de recherche géographique Open-Meteo et demande au maximum six propositions en français. Chaque proposition contient :

- `id` : identifiant géographique de la ville.
- `name` : nom de la ville.
- `country` : pays, s'il est disponible.
- `admin1` : région, si elle est disponible.

Le frontend affiche le nom, la région et le pays pour distinguer les villes qui portent le même nom.

Si la saisie change, `AbortController` annule la recherche précédente côté navigateur. Une ancienne réponse ne doit pas remplacer les suggestions de la nouvelle saisie.

## Étape 2 : sélectionner la ville

Un clic sur une proposition appelle `selectLocation`. Cette fonction demande la météo avec le nom, l'identifiant de la ville et l'unité choisie :

```http
GET /api/weather/current?city=Lille&location_id=2998324&units=celsius
```

L'identifiant évite de récupérer la météo d'une autre ville ayant le même nom. Il s'agit d'un identifiant fourni par Open-Meteo, pas de l'identifiant du compte utilisateur dans MongoDB.

Le backend récupère les coordonnées de cette ville avec l'endpoint géographique `/v1/get`, puis appelle `/v1/forecast` pour obtenir `temperature_2m` et `weather_code`. Le fuseau horaire est demandé automatiquement avec `timezone=auto`.

L'ancienne utilisation avec seulement `city` reste possible. Dans ce cas, le backend prend la première ville renvoyée par la recherche.

## Étape 3 : renvoyer et afficher la météo

Le modèle `CurrentWeather` contient :

- `city` et `country` : lieu correspondant aux données.
- `temperature` : température actuelle.
- `unit` : symbole de l'unité, par exemple °C ou °F.
- `weather_code` : code décrivant les conditions météo.
- `observed_at` : heure des données renvoyée par le fournisseur.

Quand la réponse arrive, React enregistre la météo et la ville dans l'état du composant. `editing` passe à `false` : les paramètres disparaissent et la carte météo apparaît. Si le chargement échoue, les paramètres restent ouverts avec un message d'erreur.

La carte affiche la ville, sa région, son pays, la température et une description. `observed_at` est disponible dans la réponse mais n'est pas encore affiché.

## Traduire les codes météo

L'API fournit un numéro plutôt qu'une phrase. La fonction `describeWeather` traduit ce numéro pour l'affichage.

```ts
if ([45, 48].includes(code)) return 'Brouillard';
if (code >= 61 && code <= 67) return 'Pluie';
```

La première condition signifie : si le code vaut 45 ou 48, afficher « Brouillard ». La seconde regroupe les codes de pluie compris dans cette plage. Ces valeurs sont des codes de conditions météo, pas des températures.

La version actuelle regroupe également la bruine, la neige, les averses et les orages. La valeur « Conditions inconnues » sert de résultat par défaut. Cette traduction est volontairement simplifiée : elle ne distingue pas toutes les intensités.

## Modifier le widget

La carte entière est un bouton, utilisable à la souris ou au clavier. Un clic appelle `openSettings` et remet `editing` à `true`.

La personne peut rechercher une autre ville ou choisir Celsius ou Fahrenheit. Sélectionner une nouvelle ville charge immédiatement sa météo. Pour changer uniquement l'unité, le bouton « Appliquer à Lille », par exemple, recharge la ville actuelle.

Le bouton « Annuler » referme les paramètres en conservant la météo précédemment affichée. Le focus revient sur le widget après sa fermeture et sur la recherche lors de l'ouverture des paramètres.

## Relier React et FastAPI

React utilise des chemins relatifs comme `/api/weather/locations`. Le proxy de Vite, configuré dans `front/vite.config.ts`, transmet ces requêtes au backend.

En développement local, sa destination par défaut est `http://localhost:8080`. Dans Docker, la variable `API_URL` vaut `http://backend:8000`. Le navigateur appelle donc le frontend, qui transmet la requête à FastAPI, puis FastAPI contacte Open-Meteo.

## Gestion des erreurs

- Une recherche sans résultat renvoie une liste vide et affiche « Aucune ville trouvée ».
- Une ville introuvable lors du chargement météo renvoie une erreur HTTP 404.
- Des paramètres invalides, comme une unité non prévue, renvoient une erreur HTTP 422.
- Une erreur du fournisseur météo est transformée en erreur HTTP 502.
- Les appels externes utilisent un délai d'attente de 10 secondes avec `httpx`.
- Les boutons de sélection sont désactivés pendant le chargement météo.

## Tester manuellement

1. Démarrer le projet avec `./run.sh` à la racine.
2. Ouvrir `http://localhost:3000` et se connecter.
3. Saisir `Lille`, puis attendre les propositions.
4. Sélectionner la ville en France et vérifier que le formulaire disparaît.
5. Cliquer sur le widget, choisir Fahrenheit et appliquer.
6. Vérifier que la température apparaît en °F.
7. Rouvrir les paramètres, chercher une autre ville et la sélectionner.
8. Tester une recherche sans résultat et le bouton « Annuler ».

Pour tester directement les routes :

```sh
curl 'http://localhost:8080/api/weather/locations?q=Lille'
curl 'http://localhost:8080/api/weather/current?city=Lille&location_id=2998324&units=celsius'
```

## Limites actuelles

Les paramètres sont conservés uniquement dans l'état React : recharger la page remet le widget à zéro. Aucun choix météo n'est encore enregistré dans MongoDB.

La météo se charge lors d'une sélection ou d'une application des paramètres. Il n'y a pas encore de rafraîchissement périodique.

## Prévisions sur plusieurs jours

Le dashboard contient aussi `ForecastWidget.tsx`. Il utilise le composant météo commun avec `mode="forecast"` pour partager les suggestions de villes et les paramètres. Chaque widget conserve son propre état et sa propre ville.

Le frontend appelle `fetchWeatherForecast` dans `front/src/api/weather.ts`. La route `GET /api/weather/forecast` utilise les modèles `ForecastDay` et `WeatherForecast`, puis le client `get_weather_forecast`. La résolution de la ville est partagée avec la météo actuelle dans `resolve_location`.

Exemple :

```text
/api/weather/forecast?city=Lille&location_id=2998324&units=celsius&days=5
```

Open-Meteo renvoie une prévision quotidienne avec la température minimale, la température maximale et le code météo. Les dates suivent le fuseau horaire de la ville. Le premier jour est aujourd'hui.

Le widget propose 3, 5 ou 7 jours et les unités Celsius ou Fahrenheit. La route accepte de 1 à 7 jours, avec 5 jours par défaut. Une réponse fournisseur incomplète produit une erreur 502 au lieu d'afficher des journées incorrectes.

Pour tester : sélectionner une ville dans le widget Prévisions, vérifier les cinq lignes, puis cliquer sur la carte et appliquer sept jours en Fahrenheit. Vérifier aussi que le widget de météo actuelle conserve sa propre configuration.

Les widgets utilisent maintenant shadcn/ui : Card pour les cartes, Button pour les actions, Input pour la recherche, NativeSelect pour les paramètres et Badge pour les étiquettes. Les icônes viennent de Lucide React. Les composants sont dans `front/src/components/ui` et restent modifiables dans le projet.

La configuration shadcn se trouve dans `front/components.json`, les couleurs dans `front/src/index.css`. L'alias `@/` pointe vers `front/src`. Après récupération des changements, installer les dépendances avec `npm ci` dans `front`. Si le frontend tourne dans Docker, synchroniser aussi ses dépendances avec `docker compose exec frontend npm ci`, puis `docker compose restart frontend` à la racine du projet.

Les routes météo ne demandent actuellement pas de token. La présence du widget dans le dashboard ne protège pas, à elle seule, les routes du backend.

Référence utilisée pour la recherche de villes : [documentation du géocodage Open-Meteo](https://open-meteo.com/en/docs/geocoding-api).
