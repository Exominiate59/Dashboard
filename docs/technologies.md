# Choix technologiques

Comparaison des options envisagées pour chaque couche, puis justification de la pile
retenue : **React + TypeScript**, **Python + FastAPI**, **MongoDB**.

Les critères sont les mêmes pour les trois couches :

| Critère | Ce qu'il mesure |
|---|---|
| Maîtrise de l'équipe | Ce que nous savons déjà faire, sans temps d'apprentissage |
| Mise en route | Temps entre un dossier vide et une première fonctionnalité |
| Adéquation au sujet | Widgets configurables, appels d'APIs externes, OAuth, rafraîchissement |
| Écosystème | Bibliothèques disponibles pour nos besoins précis |
| Robustesse | Typage, validation, erreurs détectées avant l'exécution |
| Coût d'exploitation | Poids de l'image Docker, mémoire, complexité de déploiement |

## Frontend

| | **React 19** | Angular 20 | Vue 3 |
|---|---|---|---|
| Maîtrise de l'équipe | **Déjà maîtrisé** par les deux membres, utilisé sur des projets précédents | **Jamais utilisé** | **Jamais utilisé** |
| Mise en route | Vite, projet prêt en une commande | CLI complète mais structure imposée | Vite, très rapide |
| Adéquation au sujet | Composants indépendants, idéal pour des widgets autonomes | Même capacité, avec plus de cérémonie | Même capacité |
| Écosystème | Le plus large : routage, UI, glisser-déposer | Complet et intégré, tout vient d'Angular | Plus restreint, souvent des portages de React |
| Robustesse | TypeScript optionnel, activé ici | TypeScript et injection de dépendances imposés | TypeScript bien supporté |
| Coût | Bundle léger (~115 ko gzip ici) | Bundle plus lourd, compilation plus lente | Le plus léger |

Point déterminant : **nous n'avons jamais écrit une ligne d'Angular ni de Vue**, alors
que React faisait déjà partie de nos acquis. Angular impose une architecture (modules,
services, RxJS) qui aurait structuré le projet, mais apprendre le framework **et** livrer
les widgets dans le temps imparti n'était pas réaliste à deux. Le même raisonnement écarte
Vue, pourtant le plus simple des trois.

## Backend

| | **Python 3.12 + FastAPI** | Java 21 + Spring Boot | PHP 8 + Symfony |
|---|---|---|---|
| Maîtrise de l'équipe | **Langage le mieux maîtrisé** des deux membres | Vu en cours, jamais utilisé sur un projet web | **Jamais utilisé** |
| Mise en route | Une route en 5 lignes | Beaucoup de configuration avant la première route | Console Symfony efficace, mais structure lourde |
| Adéquation au sujet | `async` natif, parfait pour enchaîner des appels d'APIs externes | Très solide, pensé pour de grosses applications | Convient, moins naturel en asynchrone |
| Écosystème | `httpx`, `pwdlib` (Argon2), `PyJWT`, `pymongo` | Écosystème mature, tout existe | `symfony/http-client`, bundles OAuth |
| Robustesse | Validation par Pydantic, typage à l'exécution | Typage statique à la compilation, le plus strict | Typage progressif |
| Coût | Image ~200 Mo, démarrage immédiat | Image plus lourde, JVM à chauffer | Image légère, souvent PHP-FPM + serveur web |

Là encore, l'expérience tranche : **PHP n'a jamais été pratiqué par l'équipe**, et Java
n'a été vu qu'en cours, jamais sur un projet web complet. Python est le langage que nous
écrivons le plus couramment.

Atout décisif de **FastAPI** : la documentation interactive `/docs` est générée à partir
des modèles, sans travail supplémentaire. Elle nous sert à tester les routes pendant tout
le développement et à les démontrer en soutenance.

**Spring Boot** serait le choix d'un projet long et d'une grosse équipe : son typage
strict évite des erreurs que Pydantic ne voit qu'à l'exécution. Pour deux personnes et
quelques semaines, la configuration coûte plus qu'elle ne rapporte.

## Base de données

| | **MongoDB 8** | PostgreSQL 17 | MySQL 8 |
|---|---|---|---|
| Maîtrise de l'équipe | Prise en main immédiate | SQL connu, modélisation à poser | SQL connu |
| Mise en route | Aucun schéma à écrire | Migrations à gérer dès le début | Migrations à gérer |
| Adéquation au sujet | La `config` d'un widget change selon son type : un document s'y prête | Faisable en JSONB, plus de travail | Faisable en JSON, moins pratique |
| Écosystème | `pymongo` officiel, asynchrone | `asyncpg`, `SQLAlchemy` | Connecteurs équivalents |
| Robustesse | Pas de schéma imposé : la validation incombe au code | Contraintes et clés étrangères garanties par la base | Idem PostgreSQL |
| Coût | Un conteneur, aucune configuration | Un conteneur, configuration simple | Un conteneur |

Le point qui a tranché : **chaque type de widget a ses propres paramètres**. Une météo
stocke `city` et `units`, un widget GitHub stocke `repo` et `limit`. En SQL, il faudrait
une table par type de widget ou une colonne JSON ; en MongoDB, c'est un champ `config`
dans le document.

Le défaut assumé est l'absence de schéma : c'est le code qui garantit la cohérence, via
les modèles Pydantic et la fonction `validate_config()` du registre des services.

## Bibliothèques utilisées

Le sujet rappelle de ne pas réinventer la roue : chaque brique ci-dessous remplace du code
que nous aurions dû écrire et maintenir.

### Front

| Bibliothèque | Rôle | Pourquoi elle plutôt qu'autre chose |
|---|---|---|
| `react` + `react-dom` | interface et état des composants | le cœur de la pile choisie |
| `react-router-dom` | routage `/login`, `/register`, `/dashboard`, `/admin` | la solution de référence, et la seule à gérer simplement les gardes de route |
| `vite` + `@vitejs/plugin-react` | serveur de développement, build, proxy vers l'API | démarrage instantané et rechargement à chaud, là où Webpack demande de la configuration |
| `tailwindcss` + `@tailwindcss/vite` | styles | évite un fichier CSS par composant et garantit une échelle d'espacements cohérente |
| `shadcn` + `radix-ui` | composants Button, Card, Badge, Input, Select | composants accessibles au clavier et pilotés par nos tokens de thème, copiés dans le projet plutôt qu'importés d'une boîte noire |
| `class-variance-authority`, `cn` | variantes de classes CSS | dépendances de shadcn |
| `lucide-react` | icônes | jeu d'icônes cohérent, importées une par une donc sans poids inutile |
| `@fontsource-variable/geist`, `tw-animate-css` | police et animations | police servie avec l'application, sans appel à un CDN externe |
| `typescript`, `oxlint` | typage et analyse statique | erreurs détectées avant l'exécution ; oxlint est bien plus rapide qu'ESLint |

Aucune bibliothèque de graphiques : la courbe du widget d'historique est un `<polyline>` SVG
d'une dizaine de lignes. Ajouter Chart.js ou Recharts pour une seule courbe aurait pesé
plus lourd que le gain.

Aucune bibliothèque de glisser-déposer : l'API HTML5 native suffit pour réordonner les
widgets, et elle est doublée d'un déplacement au clavier.

### Back

| Bibliothèque | Rôle |
|---|---|
| `fastapi` + `uvicorn` | routes HTTP, validation, documentation `/docs` |
| `pydantic`, `pydantic-settings` | modèles de données et lecture du `.env` |
| `pymongo` | accès MongoDB en asynchrone |
| `httpx` | appels aux APIs externes, en asynchrone |
| `pwdlib[argon2]` | hachage des mots de passe |
| `PyJWT` | création et vérification des jetons |
| `cryptography` | chiffrement des jetons OAuth stockés en base |
| `ruff` | analyse statique et mise en forme |

## Les trois piles envisagées

| | **Retenue** | Alternative « entreprise » | Alternative « classique web » |
|---|---|---|---|
| Frontend | React + TypeScript | Angular | Vue |
| Backend | Python + FastAPI | Java + Spring Boot | PHP + Symfony |
| Base | MongoDB | PostgreSQL | MySQL |
| Avantage principal | Rapidité, écrite dans des langages que nous maîtrisons | Robustesse et typage de bout en bout | Hébergement simple et très répandu |
| Frein principal | Vérifications surtout à l'exécution | Temps d'apprentissage et configuration | Asynchrone moins naturel pour agréger des APIs |

## Pourquoi React et Python

1. **Les compétences de l'équipe.** Nous maîtrisions déjà React et Python, tandis
   qu'**Angular, Vue et PHP n'avaient jamais été utilisés** par aucun des deux membres.
   Choisir une technologie inconnue aurait coûté plusieurs jours d'apprentissage, pris sur
   les services et les widgets, c'est-à-dire sur ce qui est évalué. Le sujet demande de
   justifier les choix « selon les besoins du projet et les compétences de l'équipe » :
   c'est exactement ce critère qui a tranché.
2. **Le projet est un agrégateur d'APIs.** Le back passe son temps à appeler Open-Meteo,
   Riot, GitHub et Binance. `async`/`await` avec `httpx` rend ces appels simples et non
   bloquants.
3. **Un widget est un composant.** Chaque widget React gère son état, sa configuration et
   son rafraîchissement. Ajouter un service revient à écrire un composant et à
   l'enregistrer dans `widgets/registry.tsx`.
4. **La documentation automatique.** `/docs` donne une interface de test complète dès la
   première route, utile à deux et pendant la soutenance.
5. **Le stockage colle au besoin.** Les configurations de widgets sont hétérogènes : un
   document MongoDB les stocke sans table supplémentaire ni migration.
6. **Le PoC l'a confirmé.** Avant de développer, le [proof of concept](../poc/README.md)
   a validé l'enchaînement géocodage puis météo, le rafraîchissement périodique et la
   configuration d'un widget.

## Ce que nous ferions autrement

- **Si le projet devait durer** : PostgreSQL, pour que les contraintes soient garanties
  par la base plutôt que par le code.
- **Si l'équipe était plus grande** : Angular ou un front React avec une architecture plus
  imposée, pour limiter les divergences de style entre développeurs.
- **Si les données devenaient sensibles** : un typage statique de bout en bout, donc
  plutôt Java ou TypeScript côté serveur.
