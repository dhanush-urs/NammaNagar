#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! docker compose version >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "Install and start Docker Desktop with Compose v2, then run this script again." >&2
  exit 1
fi
if [[ ! -e .env ]]; then
  umask 077
  key="$(openssl rand -hex 32)"
  dbpw="$(openssl rand -hex 24)"
  sed -e "s/REPLACE_WITH_RANDOM_HEX_64_CHARACTERS/$key/g" -e "s/REPLACE_WITH_RANDOM_HEX_48_CHARACTERS/$dbpw/g" .env.example > .env
fi
if grep -q 'REPLACE_WITH_' .env; then
  echo "Replace the placeholders in .env first. See README.md." >&2
  exit 1
fi
docker compose build web
docker compose up -d --wait db
docker compose run --rm web flask --app app init-db
docker compose up -d --wait web
echo "NammaNagar is ready at http://$(docker compose port web 8000)"
