# AutoHub

A self-hosted personal automation OS built for Raspberry Pi 5. AutoHub bundles a web terminal, plugin runner, Docker manager, n8n workflow integration, file browser, and Telegram notifications into a single Docker Compose stack — accessible from anywhere via a Cloudflare Tunnel.

---

## Features

- **Dashboard** — system health at a glance: container status, active plugins, scheduled jobs, n8n workflow states
- **Web Terminal** — full xterm.js terminal over WebSocket with named sessions, multi-tab support, workspace and repo pickers, and Claude Code profile switching
- **Plugin System** — drop in Node.js plugin folders; run them manually or on a cron schedule with BullMQ; results pushed via Telegram
- **Docker Manager** — list all containers, start / stop / restart individual services or the whole stack, run a network speed test
- **n8n Workflows** — browse, activate, and deactivate n8n automation workflows from the AutoHub UI
- **File Manager** — browse and manage files across home, workspace, and data volumes
- **Research** — archive of research projects (boards, tasks, threaded notes with images); projects can be paired to their own public subdomain served read-only by `research-site`
- **Calendar** — view scheduled jobs in a calendar layout
- **Settings** — timezone configuration, session & device management, full login history
- **Authentication** — two-step login (password + OTP via Telegram), device trust (permanent devices skip OTP), rolling JWT sessions, Redis-backed refresh tokens

---

## Architecture

```
Browser
  └─► Cloudflare Tunnel → Coolify Traefik (:80/:443)
        ├─► coolify.<domain>  → Coolify dashboard
        └─► autohub.<domain>  → Nginx
              ├─► /api/         → Backend  (NestJS)
              ├─► /n8n/         → n8n
              ├─► /terminal-ws/ → Terminal (node-pty WS)
              ├─► /files-api/   → Files service
              ├─► /mails-api/   → Mails service
              └─► /             → Frontend (Next.js)
        └─► <research hostname> → research-site (Next.js, :3000) → Backend public routes
              (paired per project; routed by Coolify's proxy, NOT through the AutoHub nginx)

Public HTTPS via the tunnel, no port-forwarding. cloudflared and the AutoHub
stack both run as Coolify resources.
```

### Services

| Service | Image / Build | Purpose |
|---|---|---|
| `postgres` | postgres:16-alpine | Primary database |
| `redis` | redis:7-alpine | Session store + BullMQ queue |
| `n8n` | n8nio/n8n | Workflow automation |
| `backend` | `./backend` | NestJS REST API |
| `frontend` | `./frontend` | Next.js 14 app |
| `research-site` | `./research-site` | Public read-only research site (Next.js, port 3000, no published ports) |
| `terminal` | `./terminal` | WebSocket PTY server |
| `files` | `./files` | File browser API |
| `mails` | `./mails` | Mail app API (SQLite) |
| `nginx` | `./nginx` | Reverse proxy (config + htpasswd baked in) |

`cloudflared` (Cloudflare Tunnel connector) runs as a separate Coolify resource, not in this compose file.

### Technology Stack

**Frontend**
- Next.js 14 (App Router), React 18, Tailwind CSS
- TanStack Query for data fetching, Zustand for local state
- xterm.js for the in-browser terminal
- lucide-react icons, date-fns, react-markdown

**Backend**
- NestJS 10, TypeORM, PostgreSQL 16
- BullMQ + Redis for scheduled plugin jobs
- Passport + JWT for authentication
- node-telegram-bot-api for Telegram notifications
- ua-parser-js for device fingerprinting

**Terminal service**
- Express + ws + node-pty
- Multi-session management with named sessions
- Claude Code profile switching (saves / restores `~/.claude` credentials per account)

---

## Quick Start

### Prerequisites

- Raspberry Pi 5 (4 GB+ RAM) running Raspberry Pi OS 64-bit (Bookworm)
- Docker and Docker Compose v2 installed
- A Cloudflare account with a domain managed by Cloudflare DNS (free tier works)

### 1. Install Docker (if not already installed)

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in, then verify:
docker compose version
```

### 2. Clone and configure

```bash
git clone https://github.com/DahamDissanayake/auto-hub.git
cd auto-hub
cp .env.example .env
nano .env
```

Fill in every variable (see [Environment Variables](#environment-variables) below).

### 3. Deploy

The stack runs on **Coolify** (self-hosted PaaS). See [Deployment](#deployment) for the
full setup — in short:

1. Install Coolify on the Pi and open its dashboard.
2. Add AutoHub as a **Docker Compose** resource pointed at this repo / `main` / `docker-compose.yml`.
3. Put the `.env` values in the resource's Environment Variables.
4. Set the `nginx` service's domain to `http://<your-host>` (SSL off — the Cloudflare
   edge terminates TLS), leave the other services blank.
5. Deploy. First build takes ~15–20 min on a Pi 5 (5 images).

A local `docker compose up -d --build` from this directory still works for development, but
the production stack is Coolify-managed.

### 4. Set up Cloudflare Tunnel

`cloudflared` runs as its own Coolify **Docker Compose** resource (host network, just the
`TUNNEL_TOKEN`), so it stays up independently of AutoHub redeploys.

1. **Cloudflare Zero Trust → Networks → Tunnels** → create a tunnel, copy its token.
2. Add a `cloudflared` Coolify resource with `TUNNEL_TOKEN` set to that value.
3. In the tunnel's **Public Hostname** settings, add:
   - **Subdomain:** `autohub` · **Domain:** `yourdomain.com`
   - **Type:** HTTP · **URL:** `localhost:80` (Coolify's Traefik) · **HTTP Host Header:** the full hostname
4. Ensure Cloudflare **SSL/TLS mode = Full**.

Visit `https://autohub.yourdomain.com` — you should reach the login screen.

### 5. Log in

Use the `ADMIN_PASSWORD` from your `.env` file. On first login from a new device, AutoHub sends a one-time code via Telegram (if configured). You can mark a device as **permanent** in Settings to skip OTP on future logins.

---

## Environment Variables

Copy `.env.example` to `.env` and set each value before starting the stack.

| Variable | Required | Description |
|---|---|---|
| `POSTGRES_PASSWORD` | Yes | PostgreSQL password |
| `ADMIN_PASSWORD` | Yes | AutoHub login password |
| `JWT_SECRET` | Yes | Secret for signing JWTs — generate with `openssl rand -hex 64` |
| `DOMAIN` | Yes | Public domain, e.g. `autohub.yourdomain.com` (no `https://`) |
| `TIMEZONE` | Yes | IANA timezone string, e.g. `Asia/Colombo` |
| `CLOUDFLARE_TUNNEL_TOKEN` | Yes | Token from the Cloudflare Tunnel dashboard |
| `FRONTEND_URL` | Yes | Full HTTPS URL for CORS, e.g. `https://autohub.yourdomain.com` |
| `TELEGRAM_BOT_TOKEN` | Optional | Bot token from @BotFather — enables OTP and plugin notifications |
| `TELEGRAM_CHAT_ID` | Optional | Your Telegram chat ID — required when bot token is set |
| `N8N_API_KEY` | Optional | n8n API key — enables workflow management from AutoHub |
| `RESEARCH_SITE_KEY` | Yes (for research site) | Shared secret between `backend` and `research-site`; must be the same value for both. Generate with `openssl rand -hex 32`. Without it the backend rejects public research requests (401) |
| `GH_TOKEN` | Optional | GitHub PAT — used by the terminal for authenticated git operations |

---

## Authentication

AutoHub uses a two-step login flow:

1. **Password** — the `ADMIN_PASSWORD` from `.env`
2. **OTP** — a six-digit code sent to Telegram (skipped if the device is marked permanent)

Sessions are stored in Redis with a rolling 7-day TTL on permanent devices. Access tokens are short-lived JWTs; refresh tokens rotate on each use. You can review all active sessions, revoke individual ones, or sign out of all devices from the **Settings → Sessions & Devices** page.

---

## Plugins

Plugins are Node.js scripts that AutoHub can run on demand or on a cron schedule.

### Structure

```
plugins/
└── my-plugin/
    ├── manifest.json
    └── index.js
```

**`manifest.json`**
```json
{
  "slug": "my-plugin",
  "name": "My Plugin",
  "description": "Does something useful",
  "entryFile": "index.js",
  "configSchema": []
}
```

**`index.js`**
```js
exports.run = async function(config) {
  return { result: 'hello from my-plugin' };
};
```

### Deploying a plugin

Drop the plugin folder into `./backend/plugins/` (mapped to `/app/plugins` in the container), then register it from the AutoHub Plugins page or via the API:

```bash
curl -X POST http://localhost/api/plugins/register \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"slug":"my-plugin"}'
```

### Scheduling

Plugins can be scheduled with a cron expression from the AutoHub UI or API. Jobs are queued via BullMQ and run in the backend container. On completion, a Telegram notification is sent with the result.

---

## Terminal

The web terminal connects over WebSocket to a `node-pty` process running inside the `terminal` container. Features:

- **Named sessions** — create, resume, and switch between persistent terminal sessions
- **Workspace picker** — switch between configured workspace directories (`home`, `github`, `auto-hub`)
- **Repo picker** — browse git repositories in the workspace and open them directly
- **Clone dialog** — clone a GitHub repo from the UI
- **Grid view** — view multiple terminal panes side by side
- **Markdown browser** — read `.md` files from the current directory in a side drawer
- **Claude Code profiles** — the terminal service manages multiple Claude Code accounts, saving and restoring credentials per profile

---

## Deployment

The Pi runs **Coolify**; AutoHub and `cloudflared` are Coolify resources.

- **Host / dashboard:** Coolify manages the Docker stack. Reach it at `https://coolify.<your-domain>`.
- **Deploy a change:** the Coolify resource is **not** git-connected, so pushing to `main`
  does not deploy. Deploy manually: `git pull` in `~/repo/auto-hub` on the Pi, build the changed
  service images, then update the compose stored in Coolify (or the copy generated under
  `/data/coolify/applications/<uuid>/`) with the new image tags and bring the services up.
  First build ~15-20 min on a Pi 5. See also [Pairing a subdomain](#pairing-a-subdomain-to-a-research-project).
- **Env vars:** set on the `auto-hub` resource in Coolify — not a committed `.env`.
- **Public access:** Cloudflare Tunnel → Coolify Traefik → the stack's `nginx`
  (`autohub.<your-domain>`). Traefik owns host ports 80/443.
- **nginx config:** `nginx.conf` and the `/n8n/` basic-auth `htpasswd` are baked into a small
  image at build (`nginx/Dockerfile`; htpasswd is generated from `ADMIN_PASSWORD`, user `admin`).
  Editing `nginx.conf` now needs a redeploy, not a hot reload.
- **Docker data-root** is `/mnt/data/docker` (SSD); a `docker.service` drop-in waits for that
  mount at boot.
- **Data:** Postgres / n8n / mails live in Coolify-managed volumes named
  `<resource-uuid>_{postgres-data,n8n-data,mails-data}`. They survive redeploys; recreating the
  Coolify resource changes the UUID and would need a data copy.
- **Migration record:** `docs/superpowers/specs/2026-08-28-coolify-migration-design.md`.

---

## IR buttons from iPhone

Recorded IR buttons can be pressed from iPhone Shortcuts, anywhere, through the tunnel.

1. Open AutoHub at its public https address, then **IR Remote → iPhone**.
2. **Create key** and copy it. It is shown once, and it can only press IR buttons.
3. In Shortcuts, add **Get Contents of URL** with a button's link, method `POST` and a header
   `X-IR-Key` holding the key. Then add **Show Notification**
   with **Contents of URL**, so a cancelled key or deleted button is visible. The Shortcut's name is
   what you say to Siri.

**Cancel key** or **Replace key** stops every Shortcut using the old key. A reply of "sent" means the
LED fired, not that the device responded. A deleted and re-recorded button gets a new link.

## Pairing a subdomain to a research project

Each research project can be served publicly on its own hostname by the `research-site`
service. **Coolify keeps its own copy of the compose file.** The new `research-site` service and
the backend's `RESEARCH_SITE_KEY` / `RESEARCH_DATA_DIR` / `research_data` volume do not exist in
production until the stored compose is updated by hand and the stack is redeployed. Traffic goes Cloudflare Tunnel, then Coolify's proxy, then `research-site` directly;
it does not pass through the AutoHub nginx. Steps (deploys here are manual, Coolify is not
git-connected, so the `research-site` resource and its env must be set up by hand):

1. **AutoHub:** open Research > the project > Settings > Subdomains and add the hostname
   (e.g. `reflex.yourdomain.com`).
2. **Cloudflare DNS:** add a CNAME for that hostname pointing at the existing tunnel
   (`<tunnel-id>.cfargotunnel.com`, proxied).
3. **Cloudflare tunnel:** add a public hostname for it pointing to the Coolify proxy, the same
   target as the other AutoHub hostnames (HTTP, `localhost:80`, HTTP Host Header set to the full hostname).
4. **Coolify:** the stack is one compose resource. On the `research-site` **service** inside it,
   add the hostname as a domain with the port, e.g. `https://research.example.com:3000`, so
   Traefik routes to port 3000 (the Cloudflare edge terminates TLS).
5. **Coolify env:** set `RESEARCH_SITE_KEY` for the stack (same value for `backend` and
   `research-site`), then redeploy both.
6. **AutoHub:** set the project's visibility to **public**.

What visitors can see: the project board, tasks and their threads (including images), read-only.
They cannot edit anything, and admin-only data and the AutoHub app itself are not reachable
from the research hostname. Any project whose visibility is not public (hidden, or anything other than public) returns 404
("Nothing here"), as does any hostname not paired to a public project. Hidden thread entries and
their images are not served. Public backend routes require the key; requests without it get 401.

---

## Day-to-day commands

Container names are Coolify-generated (`nginx-<uuid>-<n>`, …); use `docker` directly or the
Coolify UI (Logs / Terminal / Restart per service).

```bash
# Status of the whole stack
docker ps --format '{{.Names}}\t{{.Status}}' | grep -v coolify

# Tail one service's logs (tab-complete the name)
docker logs -f "$(docker ps -qf name=backend-)"

# Restart one service
docker restart "$(docker ps -qf name=backend-)"

# Shell into a service
docker exec -it "$(docker ps -qf name=backend-)" sh

# Check the database
docker exec -it "$(docker ps -qf name=postgres-)" psql -U autohub -d autohub
```

---

## Troubleshooting

**502 Bad Gateway / blank frontend**
```bash
docker compose logs nginx
docker compose logs frontend
# Frontend build may still be compiling — wait ~30 s and reload
```

**Backend health check fails**
```bash
docker logs "$(docker ps -qf name=backend-)"
# Check DATABASE_URL and REDIS_URL are reachable
docker exec "$(docker ps -qf name=backend-)" sh -c 'echo $DATABASE_URL'
```

**`cloudflared` keeps restarting**
```bash
docker logs "$(docker ps -qf name=cloudflared)"
# TUNNEL_TOKEN is likely missing or malformed on the cloudflared Coolify resource
```

**OTP never arrives on Telegram**
```bash
# Test the bot directly:
curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  -d chat_id="${TELEGRAM_CHAT_ID}" -d text="test"
# Response should contain "ok":true
```

**Wipe everything and start fresh (destructive — deletes DB)**
In Coolify: stop the `auto-hub` resource, delete its `*-data` volumes, redeploy.

---

## Project layout

```
auto-hub/
├── backend/          # NestJS API (auth, plugins, docker, n8n, scheduler, …)
├── frontend/         # Next.js 14 app
├── terminal/         # WebSocket PTY server + Claude Code profile manager
├── research-site/    # Public read-only research site (Next.js standalone)
├── files/            # File browser API
├── nginx/            # Dockerfile + nginx.conf (htpasswd generated at build)
├── dev-logs/         # Setup guides and test notes
└── docker-compose.yml
```
