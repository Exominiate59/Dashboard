# Frontend

React, TypeScript, Tailwind CSS et Vite.

```sh
npm install
npm run dev
```

En local, le proxy Vite envoie `/api` et `/about.json` vers le back sur `http://localhost:8080`.
Dans Docker, la variable `API_URL` pointe vers `http://backend:8000`.

## Organisation

- `src/pages/` : pages (connexion, inscription, dashboard).
- `src/components/` : composants partagés.
- `src/widgets/` : un composant par service (météo, Riot, marché, GitHub) et `registry.tsx`.
- `src/index.css` : Tailwind et styles communs.

```sh
npm run build
npm run lint
```
