#!/usr/bin/env bash
# Run on Aman's server after CI has pushed Chowk images to GHCR.
set -euo pipefail
APP_DIR="${APP_DIR:-/srv/chowk}"
cd "$APP_DIR"
for f in api.env deploy.env docker-compose.yml; do
  [[ -f "$f" ]] || { echo "Missing $APP_DIR/$f" >&2; exit 1; }
done
set -a
# shellcheck disable=SC1091
source api.env
# shellcheck disable=SC1091
source deploy.env
set +a
: "${API_TAG:?API_TAG must be set in deploy.env}"
: "${WEB_TAG:?WEB_TAG must be set in deploy.env}"
: "${GHCR_OWNER:?GHCR_OWNER must be set in deploy.env}"

docker compose config --quiet
docker compose pull api web
docker compose up -d --no-deps api
docker compose up -d --no-deps web

check() {
  local url="$1"
  for _ in $(seq 1 30); do
    curl -fsS "$url" >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}
check http://127.0.0.1:3003/api/v1/health || { docker compose logs --tail=100 api; exit 1; }
check http://127.0.0.1:3002/ || { docker compose logs --tail=100 web; exit 1; }
echo "Deployed chowk-api:${API_TAG} and chowk-web:${WEB_TAG} — health OK"
docker image prune -f >/dev/null
