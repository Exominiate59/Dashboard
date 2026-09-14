#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

FRONT_PORT=3000
BACK_PORT=8080
MONGO_PORT=27017

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker est introuvable. Installez Docker Desktop puis relancez ./run.sh." >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Docker est arrêté. Démarrez Docker Desktop puis relancez ./run.sh." >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose est requis. Mettez à jour Docker Desktop." >&2
  exit 1
fi

# Crée .env depuis .env.example avec un secret JWT généré.
if [[ ! -f .env ]]; then
  secret=$(python3 -c "import secrets; print(secrets.token_urlsafe(32))" 2>/dev/null || openssl rand -base64 32 | tr -d '\n')
  sed "s|^JWT_SECRET=.*|JWT_SECRET=${secret}|" .env.example >.env
  echo ".env créé avec un nouveau JWT_SECRET."
fi
if ! grep -qE '^JWT_SECRET=.+' .env; then
  echo "JWT_SECRET est vide dans .env. Générez-en un :" >&2
  echo '  python3 -c "import secrets; print(secrets.token_urlsafe(32))"' >&2
  exit 1
fi

# Un port déjà utilisé par un autre projet empêcherait le démarrage.
project_ports=$(docker compose ps --format '{{.Ports}}' 2>/dev/null || true)
for port in "$FRONT_PORT" "$BACK_PORT" "$MONGO_PORT"; do
  if [[ "$project_ports" == *":${port}->"* ]]; then
    continue
  fi
  if (echo >"/dev/tcp/127.0.0.1/${port}") >/dev/null 2>&1; then
    echo "Le port ${port} est déjà utilisé." >&2
    owner=$(docker ps --filter "publish=${port}" --format '{{.Names}}' | head -1)
    if [[ -n "$owner" ]]; then
      echo "  Conteneur responsable : ${owner}" >&2
      echo "  Arrêtez-le : docker stop ${owner}" >&2
    else
      echo "  Trouvez le programme : lsof -nP -iTCP:${port} -sTCP:LISTEN" >&2
    fi
    exit 1
  fi
done

echo "Construction et démarrage de MongoDB, FastAPI et React…"
docker compose up -d --build --remove-orphans

echo "Attente du backend…"
for _ in $(seq 1 60); do
  if curl -fs "http://localhost:${BACK_PORT}/api/health" >/dev/null 2>&1; then
    printf '\nProjet démarré :\n'
    printf '  Application : http://localhost:%s\n' "$FRONT_PORT"
    printf '  API (docs)  : http://localhost:%s/docs\n' "$BACK_PORT"
    printf '  About       : http://localhost:%s/about.json\n' "$BACK_PORT"
    printf '  MongoDB     : mongodb://localhost:%s\n' "$MONGO_PORT"
    printf '\nLogs    : docker compose logs -f backend\n'
    printf 'Arrêter : docker compose down\n'
    exit 0
  fi
  sleep 1
done

echo "Le backend ne répond pas après 60 secondes. Derniers logs :" >&2
docker compose logs --tail 30 backend >&2
exit 1
