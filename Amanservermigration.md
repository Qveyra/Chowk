# Chowk → Aman's Home Server Migration & Integration Plan

> **Goal:** Deploy Chowk (`Qveyra/Chowk`, formerly `aarogyaojha/Chowk`) at **`https://qveyra.com`** on Aman's Ubuntu home server using the same proven pipeline as menu-saas and TrackIt (GitHub Actions → GHCR → Tailscale SSH → Compose), and connect it to `https://menu.qveyra.com` and `https://trackit.qveyra.com`.
>
> **Companion plans:** `menu-saas/Amanservermigration.md` and `TrackIt` deployment (both live). This document follows the **current code** in this repo (Node 24, pnpm 10, NestJS 11 + Mongoose, Next.js).
>
> **Progress:** Steps 1–6 of 6 ✅ + UI smoke test ✅ — migration complete (see §8 checklist).

---

## 0. Existing infrastructure (already live — do NOT rebuild)

| Item                 | Value                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server               | `amanserver-1`, LAN `192.168.1.98`, Tailscale `100.66.39.107`, user `deploy` (in `docker` group)                                                               |
| Cloudflare Tunnel    | `aman-server` (`d84022d2-e92c-40de-8b1f-360de56c2320`), ingress → `http://127.0.0.1:18080`                                                                     |
| Local nginx          | listens on `127.0.0.1:18080` (CasaOS owns `:8080`); `menu.qveyra.com` → `127.0.0.1:3000`, `trackit.qveyra.com` → `3001`/`4000`                                 |
| Cloudflare SSL       | **Flexible** for all `*.qveyra.com` hostnames (and `qveyra.com`)                                                                                               |
| GHCR login on server | `deploy` already ran `docker login ghcr.io` (verify read access to `qveyra` namespace; see §7 gotchas)                                                         |
| Tailscale CI         | `tailscale/github-action@v4` + OAuth client (`tag:ci`), ACL `tag:ci → 100.66.39.107:22`; secrets exist in menu-saas/TrackIt, copy to Chowk                     |
| Live apps            | `https://menu.qveyra.com` (`menu-saas`, local Postgres `menu-saas-postgres` since 2026-12-31), `https://trackit.qveyra.com` (TrackIt, fresh local Mongo `rs0`) |
| Root domain          | `qveyra.com` (and `www`) CNAME → `aman-server` tunnel; **live** at `https://qveyra.com`                                                                        |

**Port allocation on the server (no collisions):**

| Host port            | Container port | Service                                     |
| -------------------- | -------------- | ------------------------------------------- |
| `127.0.0.1:3000`     | `3000`         | menu-saas web (existing)                    |
| `127.0.0.1:3001`     | `3000`         | TrackIt web (existing)                      |
| `127.0.0.1:4000`     | `4000`         | TrackIt API (existing)                      |
| **`127.0.0.1:3002`** | `3000`         | **Chowk web** (new)                         |
| **`127.0.0.1:3003`** | `3001`         | **Chowk API** (new)                         |
| _internal only_      | `27017`        | `chowk-mongo` (new, no host port published) |

---

## 1. Integration design (agreed: Level 1 + Level 2 for TrackIt)

### Level 1 — Links / entry points ("open menu-saas and TrackIt from inside Chowk")

- Chowk's marketing/rebrand site is already named **Qveyra** (`apps/web/src/content/site.ts`: `Qveyra Web`, `Qveyra Track`, `Qveyra Book`, `Qveyra Menu`), so `https://qveyra.com` is the natural umbrella.
- Add **"Open Qveyra Track ↗"** (`https://trackit.qveyra.com`) and **"Open Qveyra Menu ↗"** (`https://menu.qveyra.com`) links to Chowk's admin/superadmin UI (alongside the existing "Open TrackIt ↗" button in `apps/web/src/components/admin/shop-profile-editor.tsx`) and to the marketing product pages.
- Each app keeps its **own login** — clicking through opens that app where you log in separately. No SSO in this phase.

### Level 2 — Data behind the scenes (TrackIt only; already coded)

Chowk **already** has a real TrackIt API integration (`apps/api/src/tracking/tracking.service.ts` → `fetchFromTrackit`):

- A `TRACKING` shop admin saves `trackitOrgSlug` + `trackitApiKey` in **Shop Profile → TrackIt**; Chowk encrypts the key with AES-256-GCM (`TRACKIT_ENCRYPTION_KEY`, falling back to `JWT_ACCESS_SECRET`) and stores it in Chowk's Mongo.
- When a customer searches on `/{slug}/track`, Chowk's server calls `https://trackit.qveyra.com/api/v1/integrations/v1/orgs/:orgSlug/{lookup,tickets/:code}` with header `x-api-key`, maps the response, and shows the result **on Chowk's own page** (customer never leaves Chowk).
- That endpoint + `OrgApiKeyGuard` exist in TrackIt `main` (`apps/api/src/modules/tickets/integration-ticket.controller.ts`).

**Two things to fix for the new server:**

1. **Stale URLs** (pointing at old Render/Vercel deployments):
   - `apps/api/.env.example`: `TRACKIT_API_URL=https://trackit-6t34.onrender.com/api/v1` → `https://trackit.qveyra.com/api/v1`
   - `apps/web/.env.example`: `NEXT_PUBLIC_TRACKIT_URL=https://track-it-web-five.vercel.app` → `https://trackit.qveyra.com`
   - `apps/web/src/components/admin/shop-profile-editor.tsx` fallback URL → `https://trackit.qveyra.com`
2. **Fresh org API keys:** TrackIt's DB was recreated fresh on the home server, so old keys on Render/Vercel are gone. Generate new org API keys in `https://trackit.qveyra.com` and enter them in Chowk's TrackIt tab (§5).

**menu-saas data integration is NOT in this phase.** Chowk's `MENU_QR` template currently has `catalog: true, qr: false` (`packages/shared/src/constants/index.ts` `TEMPLATE_FEATURES`) and uses its own local catalog. If you later want Chowk to show a menu-saas restaurant's live menu, menu-saas first needs a read-only `/api/integrations/...` endpoint with an API key — a separate feature project. Keep the "Qveyra Menu — Coming soon" marketing copy until then.

### Level 3 — Single sign-on (deferred)

Chowk (Mongo), TrackIt (Mongo), and menu-saas (local Postgres) have separate user tables and JWT secrets. True "log in once everywhere" needs OIDC/OAuth or a shared identity provider — out of scope for deployment.

---

## 2. Repo changes required in `Qveyra/Chowk`

Work on a new branch `dev` so production `main` stays clean until cutover. All files below are additive except the small config/URL edits.

### 2.1 `apps/web/next.config.ts` — enable standalone output

```ts
import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@chowk/shared"],
  devIndicators: false,
};
export default nextConfig;
```

> Verify `apps/web/.next/standalone/apps/web/server.js` (or `server.js`) after a local `pnpm --filter @chowk/web build`; adjust the Dockerfile `CMD` path to match.

### 2.2 `.dockerignore`

```text
node_modules
**/node_modules
.next
**/.next
dist
**/dist
.git
.env
.env.*
!.env.example
*.log
.turbo
coverage
.trackit-ref
```

### 2.3 `Dockerfile.api` (pnpm + Node 24 + native `argon2`)

```dockerfile
FROM node:24-bookworm-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm --filter @chowk/shared build && pnpm --filter @chowk/api build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3001
RUN apt-get update && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs chowk
# Full pnpm node_modules preserves workspace symlinks and compiled argon2 native binary.
COPY --from=builder --chown=chowk:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=chowk:nodejs /app/package.json ./package.json
COPY --from=builder --chown=chowk:nodejs /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder --chown=chowk:nodejs /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=chowk:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=chowk:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=chowk:nodejs /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder --chown=chowk:nodejs /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=builder --chown=chowk:nodejs /app/packages/shared/dist ./packages/shared/dist
USER chowk
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3001/api/v1/health >/dev/null 2>&1 || exit 1
CMD ["node", "apps/api/dist/src/main.js"]
```

### 2.4 `Dockerfile.web` (standalone Next.js, build-time URLs)

```dockerfile
FROM node:24-bookworm-slim AS builder
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile
COPY packages ./packages
COPY apps/web ./apps/web
RUN pnpm --filter @chowk/shared build

# Baked into the browser bundle at build time — cannot be changed at runtime.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_TRACKIT_URL
ARG NEXT_PUBLIC_MENU_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_TRACKIT_URL=${NEXT_PUBLIC_TRACKIT_URL}
ENV NEXT_PUBLIC_MENU_URL=${NEXT_PUBLIC_MENU_URL}
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @chowk/web build \
  && test -f apps/web/.next/standalone/apps/web/server.js

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs chowk
COPY --from=builder --chown=chowk:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=chowk:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=chowk:nodejs /app/apps/web/public ./apps/web/public
USER chowk
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/ >/dev/null 2>&1 || exit 1
CMD ["node", "apps/web/server.js"]
```

> `apps/web/public` exists (`og-placeholder.webp`), so the public copy is required. `API_URL` (server-side fetch in `src/lib/public-api.ts`) falls back to `NEXT_PUBLIC_API_URL`; set `API_URL=https://qveyra.com/api/v1` in `docker-compose.yml` if you want it explicit at runtime.

### 2.5 Integration URL + link edits

- `apps/api/.env.example` → `TRACKIT_API_URL=https://trackit.qveyra.com/api/v1`
- `apps/web/.env.example` → `NEXT_PUBLIC_TRACKIT_URL=https://trackit.qveyra.com` (and add `NEXT_PUBLIC_MENU_URL=https://menu.qveyra.com`)
- `apps/web/src/components/admin/shop-profile-editor.tsx` → default fallback `https://trackit.qveyra.com`; add an **"Open Qveyra Menu ↗"** link using `process.env.NEXT_PUBLIC_MENU_URL || "https://menu.qveyra.com"` (e.g. in the `Catalog` tab or the editor header alongside the TrackIt button).
- Marketing product pages (`apps/web/src/content/site.ts` / `apps/web/src/components/marketing/*`): add "Open Qveyra Track ↗" and "Open Qveyra Menu ↗" CTAs on `/track` and `/menu`, pointing to the live apps.

### 2.6 `scripts/deploy-server.sh` (delivered by CI to `/srv/chowk/deploy-server.sh`)

```bash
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
```

### 2.7 `.github/workflows/deploy.yml` (proven pattern: GHCR + Tailscale + base64 SSH)

Follow `.github/workflows/deploy.yml` in `menu-saas` or `TrackIt`:

- Triggers: `push` to `main`/`dev`, `workflow_dispatch` with manual `api_tag`/`web_tag` rollback inputs.
- `permissions: contents: read`; `build-push` job adds `packages: write`, `platforms: linux/amd64`, GHA cache.
- `env`: `GHCR_OWNER: qveyra`, `IMAGE_API: chowk-api`, `IMAGE_WEB: chowk-web`, `NEXT_PUBLIC_API_URL: ${{ vars.NEXT_PUBLIC_API_URL }}`, `NEXT_PUBLIC_TRACKIT_URL: ${{ vars.NEXT_PUBLIC_TRACKIT_URL }}`, `NEXT_PUBLIC_MENU_URL: ${{ vars.NEXT_PUBLIC_MENU_URL }}`.
- `build-args` for `Dockerfile.web`: all three `NEXT_PUBLIC_*` vars.
- Tags: `ghcr.io/qveyra/chowk-api:sha-${GITHUB_SHA::7}` and `:${{ github.ref_name }}` (same for `chowk-web`).
- `deploy` job: `environment: ${{ github.ref_name == 'main' && 'home-server' || 'home-server-dev' }}`, `tailscale/github-action@v4` with `oauth-client-id`/`oauth-secret`/`tags: tag:ci`/`ping: ${{ secrets.SERVER_HOST }}`, `actions/checkout@v4`, then base64-encode `scripts/deploy-server.sh` and run via `appleboy/ssh-action@v1` writing `deploy.env` (`GHCR_OWNER`, `API_TAG`, `WEB_TAG`) and running `bash ./deploy-server.sh`.
- Keep existing `.github/workflows/ci.yml` (it already builds both apps with Node 24 + pnpm; add `NEXT_PUBLIC_*` dummy env for the web build step).

---

## 3. GitHub configuration for `Qveyra/Chowk`

`Nobel-hub` has **admin** rights here (unlike menu-saas/TrackIt), so all of this can be done with `gh` directly.

**Environments:**

- `home-server-dev` — no reviewers (fast iteration on `dev`)
- `home-server` — **required reviewers: Aman** (Settings → Environments → `home-server` → Required reviewers)

**Variables (`gh variable set ... --repo Qveyra/Chowk`):**

| Variable                  | Value                        |
| ------------------------- | ---------------------------- |
| `NEXT_PUBLIC_API_URL`     | `https://qveyra.com/api/v1`  |
| `NEXT_PUBLIC_TRACKIT_URL` | `https://trackit.qveyra.com` |
| `NEXT_PUBLIC_MENU_URL`    | `https://menu.qveyra.com`    |
| `GHCR_OWNER`              | `qveyra`                     |
| `SERVER_APP_DIR`          | `/srv/chowk`                 |

**Secrets (`gh secret set ... --repo Qveyra/Chowk`):**
`SERVER_HOST=100.66.39.107`, `SERVER_USER=deploy`, `SERVER_PORT=22`, `SERVER_SSH_KEY` (`~/.ssh/aman_deploy`), `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` (same values as menu-saas/TrackIt).

> `gh auth refresh --user Nobel-hub --scopes workflow` was already done for TrackIt; ensure the active `gh` account is `Nobel-hub` before pushing workflow files.

---

## 4. Server setup (`/srv/chowk`)

### 4.1 Directory + server Compose file

```bash
sudo install -d -o deploy -g deploy -m 700 /srv/chowk
sudo tee /srv/chowk/docker-compose.yml >/dev/null <<'EOF'
services:
  mongo:
    image: mongo:8
    container_name: chowk-mongo
    restart: unless-stopped
    volumes:
      - chowk-mongo:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand({ ping: 1 }).ok"]
      interval: 5s
      timeout: 3s
      retries: 10
      start_period: 10s

  api:
    image: ghcr.io/${GHCR_OWNER:-qveyra}/chowk-api:${API_TAG:-sha-local}
    container_name: chowk-api
    restart: unless-stopped
    env_file:
      - api.env
    environment:
      NODE_ENV: production
      PORT: 3001
    depends_on:
      mongo:
        condition: service_healthy
    ports:
      - "127.0.0.1:3003:3001"
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"

  web:
    image: ghcr.io/${GHCR_OWNER:-qveyra}/chowk-web:${WEB_TAG:-sha-local}
    container_name: chowk-web
    restart: unless-stopped
    environment:
      NODE_ENV: production
      PORT: 3000
      HOSTNAME: 0.0.0.0
      API_URL: https://qveyra.com/api/v1
    depends_on:
      - api
    ports:
      - "127.0.0.1:3002:3000"
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"

volumes:
  chowk-mongo:
EOF
sudo chown deploy:deploy /srv/chowk/docker-compose.yml
printf 'GHCR_OWNER=qveyra\nAPI_TAG=sha-local\nWEB_TAG=sha-local\n' | sudo -u deploy tee /srv/chowk/deploy.env >/dev/null
sudo -u deploy chmod 600 /srv/chowk/deploy.env
```

> Standalone Mongo is sufficient — Chowk does not use replica-set transactions.

### 4.2 `api.env` (chmod 600, fresh production secrets)

```bash
sudo -u deploy tee /srv/chowk/api.env >/dev/null <<'EOF'
NODE_ENV=production
PORT=3001
MONGODB_URI=mongodb://mongo:27017/chowk
WEB_ORIGIN=https://qveyra.com
TRUST_PROXY=true
COOKIE_SECURE=true
JWT_ACCESS_SECRET=<openssl rand -base64 48>
JWT_REFRESH_SECRET=<openssl rand -base64 48; must differ>
SUPERADMIN_EMAIL=admin@qveyra.com
SUPERADMIN_PASSWORD=<strong password, min 12 chars>
SMS_PROVIDER=disabled
TRACKIT_API_URL=https://trackit.qveyra.com/api/v1
TRACKIT_ENCRYPTION_KEY=<openssl rand -base64 48; min 32 chars>
EOF
sudo -u deploy chmod 600 /srv/chowk/api.env
```

> `TRACKIT_ENCRYPTION_KEY` **must stay constant** — changing it later makes existing encrypted per-shop TrackIt API keys undecryptable. `SMS_PROVIDER=disabled` is mandatory in production (`config.ts` enforces it). Swagger is off by default in production; set `SWAGGER_ENABLED=true` only temporarily if needed.
>
> **GHCR read access already verified:** `deploy`'s existing `ghcr.io` login can pull `ghcr.io/qveyra/chowk-api:sha-587deb0` — no new PAT needed.

### 4.3 nginx on `18080` — add `qveyra.com` server block

Append to `/etc/nginx/sites-available/apps` (before any catch-all):

```nginx
server {
    listen 18080;
    server_name qveyra.com www.qveyra.com;
    client_max_body_size 10m;

    location /api/v1/ {
        proxy_pass http://127.0.0.1:3003;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
        proxy_read_timeout 60s;
    }

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
    }
}
```

Then `sudo nginx -t && sudo systemctl reload nginx`.

### 4.4 Cloudflare Tunnel + DNS + SSL

```bash
sudo cloudflared tunnel route dns aman-server qveyra.com
sudo cloudflared tunnel route dns aman-server www.qveyra.com   # optional
sudo nano /etc/cloudflared/config.yml   # add under ingress, BEFORE catch-all:
#   - hostname: qveyra.com
#     service: http://127.0.0.1:18080
#   - hostname: www.qveyra.com
#     service: http://127.0.0.1:18080
sudo systemctl restart cloudflared
```

In Cloudflare dashboard → **SSL/TLS → Overview → Encryption mode: Flexible** (already set for the zone). If `qveyra.com` apex cannot be CNAMEd due to other records, use an `A` record to `27.34.65.100` proxied through Cloudflare, or keep `www` on the tunnel and redirect apex → `www` — check DNS records first.

### 4.5 Start stack & verify

```bash
sudo -u deploy docker compose -f /srv/chowk/docker-compose.yml up -d mongo
# after CI pushes images and runs deploy-server.sh:
curl -fsS http://127.0.0.1:3003/api/v1/health
curl -fsS -I http://127.0.0.1:3002/
curl -fsS https://qveyra.com/api/v1/health
curl -fsS -I https://qveyra.com/
```

Expected health response: `{"success":true,"data":{"status":"ok","uptime":...,"mongo":"connected"}}`.
Superadmin is seeded from `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` on first API boot — log in at `https://qveyra.com/login`.

### 4.6 Daily Mongo backup (same pattern as TrackIt)

`/srv/chowk/backup-mongo.sh` (`750 deploy:deploy`, starts with `cd /srv/chowk`), mirror of `/srv/trackit/backup-mongo.sh` with standalone Mongo URI:

```bash
#!/usr/bin/env bash
set -euo pipefail
cd /srv/chowk
STAMP="$(date +%F-%H%M)"
OUT=/srv/chowk/backups
mkdir -p "$OUT"
docker exec chowk-mongo mongodump --quiet \
  --uri="mongodb://127.0.0.1:27017/chowk" \
  --out="/tmp/chowk-backup-$STAMP"
docker cp "chowk-mongo:/tmp/chowk-backup-$STAMP" "$OUT/$STAMP"
docker exec chowk-mongo rm -rf "/tmp/chowk-backup-$STAMP"
tar -czf "$OUT/$STAMP.tar.gz" -C "$OUT" "$STAMP"
rm -rf "$OUT/$STAMP"
find "$OUT" -name '*.tar.gz' -mtime +14 -delete
```

Add to **`deploy`'s crontab** (`CRON_TZ=UTC`, e.g. `45 18 * * * /srv/chowk/backup-mongo.sh >> /srv/chowk/backup.log 2>&1`).

---

## 5. Integration verification (after Chowk is live)

1. In `https://trackit.qveyra.com`, log in as superadmin (`admin@qveyra.com`), create/verify an organization with slug matching a Chowk `TRACKING` shop, and **generate a fresh org API key** (`OrgApiKeyGuard` reads `x-api-key`).
2. In `https://qveyra.com/admin` → **Shop Profile → TrackIt**, enter the org slug + new API key; verify badge shows `Connected (...)`.
3. Create a ticket in TrackIt for that org, then search by ticket code / phone on `https://qveyra.com/{shop-slug}/track` — result must appear **without leaving Chowk**.
4. Click **"Open TrackIt ↗"** → `https://trackit.qveyra.com`; click **"Open Qveyra Menu ↗"** → `https://menu.qveyra.com` (separate logins, as agreed).
5. Check `https://qveyra.com/` marketing pages (`/track`, `/menu`, `/web`, `/contact`) and a shop page `/{slug}` on a phone over mobile data. (The English/नेपाली switcher is on **shop pages** only, and appears only when the shop's `enabledLanguages` includes `ne` — enable it in **Shop Profile → Basic → Enable Nepali**. The marketing homepage has no language toggle.)

**Verified 2026-12-28:** TrackIt had no orgs (fresh DB). Registered demo org `Qveyra Demo` (slug `qveyra-demo`), approved it as superadmin, marked the demo admin's email verified directly in `trackit-mongo` (TrackIt's `RESEND_API_KEY` is still the `re_123456789` placeholder — see §7), generated a fresh org API key, created ticket `DEMO-100`, and confirmed `GET /api/v1/integrations/v1/orgs/qveyra-demo/tickets/DEMO-100` with `x-api-key` returns **HTTP 200** with full ticket data. **UI smoke test (2026-12-28):** created demo `TRACKING` shop `qveyra-demo` (`6b326b4ffd6f9aac7b9a3327`), saved `trackitOrgSlug=qveyra-demo` + key (`tk_live_2b8d224e...`, encrypted in Mongo), verified `https://qveyra.com/qveyra-demo/track?q=DEMO-100` and phone `9705428340` return the live ticket **on Chowk**, verified Level 1 links (`/track`, `/menu`, shop editor header, TrackIt card), `/web` and `/contact` load, and mobile-data check on a phone passed. Language toggle was confirmed to live on shop pages (not the marketing homepage) and appears only when Nepali is enabled in **Basic → Enable Nepali**. **UI smoke test ✅ complete 2026-12-28.**

---

## 6. Rollback

Actions → _Deploy Chowk to home server_ → Run workflow with previous `api_tag`/`web_tag`, or on the server:

```bash
cd /srv/chowk
printf 'GHCR_OWNER=qveyra\nAPI_TAG=sha-<old>\nWEB_TAG=sha-<old>\n' > deploy.env
./deploy-server.sh
```

---

## 7. Gotchas / checklist

| Symptom                                                                                                | Cause                                                                                                                                                                               | Fix                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GHCR pull `401` on server for `ghcr.io/qveyra/chowk-*`                                                 | `deploy`'s GHCR PAT lacks `read:packages` for org `Qveyra`                                                                                                                          | Re-run `docker login ghcr.io` as `deploy` with a PAT including `read:packages` for `Qveyra`, or set the packages public                                                                                                                                                                  |
| `pnpm` in Docker fails                                                                                 | `corepack enable` missing or `.npmrc`/`pnpm-workspace.yaml` not copied                                                                                                              | Copy `package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc` before `pnpm install --frozen-lockfile`                                                                                                                                                                                    |
| `argon2` native module fails at runtime                                                                | Wrong libc/arch (server is `x86_64`)                                                                                                                                                | Build `linux/amd64`; `python3 make g++` in builder                                                                                                                                                                                                                                       |
| `apps/web/.next/standalone/apps/web/server.js` not found                                               | `outputFileTracingRoot` missing                                                                                                                                                     | Set to repo root in `apps/web/next.config.ts`; verify path after build                                                                                                                                                                                                                   |
| Next.js standalone cannot resolve `@chowk/shared`                                                      | pnpm symlinks not traced                                                                                                                                                            | Ensure `transpilePackages: ["@chowk/shared"]` and `outputFileTracingRoot`; test locally before CI                                                                                                                                                                                        |
| Refresh cookie / CORS fails on `qveyra.com`                                                            | `WEB_ORIGIN`, `COOKIE_SECURE`, or `TRUST_PROXY` wrong                                                                                                                               | `WEB_ORIGIN=https://qveyra.com`, `COOKIE_SECURE=true`, `TRUST_PROXY=true`; nginx sets `X-Forwarded-Proto`                                                                                                                                                                                |
| Rate limits see nginx IP for everyone                                                                  | `TRUST_PROXY` missing                                                                                                                                                               | `TRUST_PROXY=true` in `/srv/chowk/api.env`; nginx sets `X-Forwarded-For`                                                                                                                                                                                                                 |
| TrackIt lookup returns 500/404 in Chowk                                                                | Stale `TRACKIT_API_URL`, missing org API key, or wrong encryption key                                                                                                               | Use `https://trackit.qveyra.com/api/v1`, re-generate key in TrackIt, keep `TRACKIT_ENCRYPTION_KEY` stable                                                                                                                                                                                |
| `qveyra.com` does not load                                                                             | Tunnel DNS route missing or ingress order wrong                                                                                                                                     | `cloudflared tunnel route dns aman-server qveyra.com`; put `hostname: qveyra.com` before catch-all; SSL Flexible                                                                                                                                                                         |
| `pnpm audit --prod --audit-level high` fails CI                                                        | New advisory                                                                                                                                                                        | Update lockfile intentionally; never use `--no-verify` commits (Husky hooks)                                                                                                                                                                                                             |
| Docker build fails with `Cannot read file '/app/tsconfig.base.json'` / TS2339 on `@chowk/shared` types | `tsconfig.base.json` not copied into builder stage                                                                                                                                  | `COPY ... tsconfig.base.json ./` in both `Dockerfile.api` and `Dockerfile.web` (fixed in `587deb0`)                                                                                                                                                                                      |
| `docker compose config` → `yaml: line 9: did not find expected ',' or ']'`                             | `\'` escape inside YAML single-quoted healthcheck string                                                                                                                            | Use quote-free `test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand({ ping: 1 }).ok"]`                                                                                                                                                                                        |
| No English/नेपाली toggle on `https://qveyra.com/`                                                       | By design: the language switcher is in `shop-header.tsx` / `general-store/header.tsx`, rendered only when `shop.enabledLanguages` has >1 language; marketing pages are English-only | Enable **Basic → Enable Nepali** on the shop, then the `नेपाली` / `English` button appears at `https://qveyra.com/{shop-slug}` (`?lang=ne`)                                                                                                                                               |
| `ls /srv/chowk/backups/` as `amanserver` → `Permission denied`                                         | `/srv/chowk` is `700 deploy:deploy` (intentional); backup itself succeeded                                                                                                          | `sudo -u deploy ls -lh /srv/chowk/backups/`                                                                                                                                                                                                                                              |
| `chowk-api` crash-loops with `Cannot find module 'reflect-metadata'`                                   | pnpm workspace per-package deps live in `apps/api/node_modules`, not copied into runner stage                                                                                       | Copied `apps/api/node_modules` and `packages/shared/node_modules` into `Dockerfile.api` runner (fixed in `6935603`)                                                                                                                                                                      |
| TrackIt registration shows `Failed to send email notification` / no 6-digit OTP email                  | TrackIt's `RESEND_API_KEY` is the placeholder `re_123456789` from `.env.example`; `EmailService` returns 500 `EMAIL_SEND_FAILED`                                                    | For local demo: approve org as superadmin, then `docker exec trackit-mongo mongosh trackit --quiet --eval 'db.users.updateOne({email:"<email>"},{$set:{emailVerified:true}})'` so org admin can log in. Real fix (deferred): set a real `RESEND_API_KEY` + verify `qveyra.com` in Resend |
| `ci.yml` fails at `pnpm --filter @chowk/api test:cov` (coverage thresholds)                            | Pre-existing upstream gap: dormant `tracking.service.ts` has 8.4% coverage; all 239 tests pass                                                                                      | Do **not** lower thresholds (CONTRIBUTING.md forbids it); add tests in a separate feature PR. Deploy workflow builds directly and is unaffected                                                                                                                                          |
| `e2e/shops-catalog.e2e-spec.ts` failed on extra `businessTypes` key                                    | Stale test expectation vs `public-shop.dto.ts`                                                                                                                                      | Added `"businessTypes"` to the expected public shop keys (fixed in `587deb0`)                                                                                                                                                                                                            |

---

## 8. Execution order (5 steps at a time)

1. [x] **Repo prep (`dev` branch):** `next.config.ts` standalone, `.dockerignore`, `Dockerfile.api`, `Dockerfile.web`, `scripts/deploy-server.sh`, `.github/workflows/deploy.yml`, integration URL/link edits. _(Done 2026-12-28 on `dev`; verified `pnpm --filter @chowk/api build`, `pnpm --filter @chowk/web build`, standalone `apps/web/.next/standalone/apps/web/server.js` boots and serves `/`, `/track`, `/menu` 200, `eslint` + `typecheck` clean; pushed as `8ad1eaa`.)_
2. [x] **GitHub config:** vars/secrets + `home-server` (required reviewer: Aman) and `home-server-dev`; push `dev`; verify CI + image build. _(Done 2026-12-28. Both `ghcr.io/qveyra/chowk-api:sha-587deb0` and `chowk-web:sha-587deb0` built & pushed; Tailscale SSH reached the server and failed only because `/srv/chowk` does not exist yet — that is Step 3. Pre-existing `ci.yml` coverage threshold failure does not block the deploy workflow; see §7.)_
3. [x] **Server prep:** `/srv/chowk/docker-compose.yml`, `api.env`, `deploy.env`; `chowk-mongo` up healthy; GHCR read access for `deploy` ✅; nginx `18080` server block reloaded (`nginx -t` OK); Cloudflare tunnel DNS CNAMEs for `qveyra.com` + `www.qveyra.com` and ingress entries before catch-all; `cloudflared` restarted and connected (bom08). _(Done 2026-12-28.)_
4. [x] **Deploy + seed:** `6935603` built & pushed `ghcr.io/qveyra/{chowk-api,chowk-web}:sha-6935603` and CI deployed via Tailscale SSH; `chowk-web`, `chowk-api`, `chowk-mongo` all healthy; `https://qveyra.com/` → 200, `https://qveyra.com/api/v1/health` → `{"success":true,"data":{"status":"ok","uptime":...,"mongo":"connected"}}`; `/track` and `/menu` show live "Open Qveyra Track ↗" / "Open Qveyra Menu ↗" CTAs; superadmin seeded from `api.env`. _(Done 2026-12-28. Note: `ci.yml` still fails at pre-existing coverage thresholds; deploy workflow unaffected.)_
5. [x] **Integrate TrackIt + UI smoke test:** demo org `qveyra-demo` created + approved in TrackIt, fresh org API key generated, direct integration endpoint verified HTTP 200 (`DEMO-100`); demo `TRACKING` shop `qveyra-demo` created in Chowk and connected; `/qveyra-demo/track` returns live TrackIt ticket by code and phone; all Level 1 links and mobile-data check passed. _(Done 2026-12-28.)_
6. [x] **Operations:** `/srv/chowk/backup-mongo.sh` (`750 deploy:deploy`) verified — produced `2026-12-28-1328.tar.gz` (2.3 KB, valid `chowk/*.bson` dump); `deploy` crontab has `45 18 * * * /srv/chowk/backup-mongo.sh >> /srv/chowk/backup.log 2>&1`; `dev` fast-forward merged to `main` (`43ac392`); `home-server` required reviewer `AmanMahato2579` confirmed, `home-server-dev` has none. _(Done 2026-12-28. Note: `/srv/chowk` is `700 deploy:deploy`, so inspect backups with `sudo -u deploy ls -lh /srv/chowk/backups/`.)_

### Production cutover (2026-12-28)

`main` deploy run **52305156838** approved by `AmanMahato2579` (`home-server`) → `build-push` ✅ + `deploy` ✅, `/srv/chowk/deploy.env` now `API_TAG=sha-43ac392`, `WEB_TAG=sha-43ac392`; `chowk-web`, `chowk-api`, `chowk-mongo` healthy; `https://qveyra.com/` → 200 and `https://qveyra.com/api/v1/health` → `{"success":true,"data":{"status":"ok",...,"mongo":"connected"}}`. Run `52305314165` (docs-only `769f2d9`) was left waiting for approval and can be cancelled as redundant.

> **Deferred / future (not part of this deployment):** menu-saas read-only integration API + Chowk `MENU_QR` live menu proxy, SSO across the three apps, real SMS provider (`SMS_PROVIDER=disabled`), real `RESEND_API_KEY` + verified `qveyra.com` sender domain in TrackIt (so signup OTP and notification emails actually send), optional rotation of the `qveyra-demo` API key (it was shared in chat during testing — revoke & regenerate in TrackIt, then re-save in Chowk Shop Profile), image uploads, Qveyra Book.
