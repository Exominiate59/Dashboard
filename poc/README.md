# Proof of concept

Widget météo configurable, construit sur la pile du projet : un composant **React** appelle
une **API FastAPI**, qui interroge **Open-Meteo**.

## Ce que le PoC démontre

- la **pile complète** : React → FastAPI → service externe, exactement comme l'application ;
- un widget **configurable** : ville, unité de température, fréquence de rafraîchissement ;
- des **données réelles**, sans clé ni compte ;
- l'enchaînement **géocodage puis météo**, repris ensuite dans le service weather ;
- un **Timer** : le composant se rafraîchit seul à l'intervalle choisi, et nettoie son
  intervalle quand il disparaît ;
- la gestion des erreurs : **404** ville introuvable, **422** saisie invalide, **502**
  service externe indisponible.

## Lancer

Deux terminaux.

**L'API :**

```sh
cd poc
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn api:app --port 8001
```

**Le front :**

```sh
cd poc
npm install
npm run dev
```

Puis ouvrir http://localhost:5174. Le proxy Vite envoie `/api` vers l'API sur le port 8001.
La documentation interactive de l'API est sur http://localhost:8001/docs.

## Contenu

| Fichier | Rôle |
|---|---|
| `api.py` | API FastAPI : la route `/api/weather` |
| `src/WeatherWidget.jsx` | le composant React : configuration, affichage, rafraîchissement |
| `src/main.jsx`, `src/styles.css`, `index.html` | point d'entrée et styles |
| `vite.config.js` | port 5174 et proxy vers l'API |
| `requirements.txt`, `package.json` | dépendances, aux mêmes versions que le projet |

## Essayer l'API seule

```sh
curl "http://localhost:8001/api/weather?city=Lille&units=celsius"
```

```json
{
  "city": "Lille",
  "country": "France",
  "temperature": 12.1,
  "unit": "°C",
  "weather_code": 3
}
```

## Ce que l'application en a repris

- **Open-Meteo** suffit pour le service météo : gratuit, sans clé, réponses rapides.
- **Le géocodage avant la météo** : l'API météo n'accepte que des coordonnées. Ce double
  appel est repris tel quel dans `back/app/services/weather/client.py`.
- **Les appels externes passent par le serveur** : les clés restent secrètes et le
  navigateur n'a pas de contrainte CORS.
- **La normalisation des réponses** : le back renvoie un JSON simple, le composant n'a pas
  à connaître le format d'Open-Meteo.
- **Un widget est un composant React** qui gère sa configuration et son rafraîchissement.
  Dans l'application, l'intervalle est devenu unique et partagé par tous les widgets
  (`front/src/lib/timer.ts`), au lieu d'un intervalle par widget.
