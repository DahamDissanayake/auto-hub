# Research archive and task tracker: design

Date: 2026-12-17. Status: draft, awaiting approval.

## Intent and why

The user runs research projects (the first is Reflex-VLA: 53 tasks, 5 gates, IROS paper due 2027-03-01). They want AutoHub to be the place where a project is planned, worked and archived. Each task gets a thread where every piece of work is logged, so the project history is kept as it happens. A second, separate, read-only site, reachable on paired subdomains, lets other people watch progress, see what is coming, and read the documentation threads.

The look is the existing "Reflex-VLA task board" HTML design (black, Geist, cards, drawer, Gantt). The one-page scroll is replaced by tabs.

## Goals

- Create and manage multiple research projects inside AutoHub (a "Research" app tile).
- Per project, five tabs: Timeline, Tasks, Gates, Decisions, Test suites, same visual design as the HTML board.
- Every task has a thread: dated entries of plain text plus images, newest first.
- Settings per project: pair one or more subdomains, git repo link, extra resource links (label + URL), visibility (public or hidden), basic project details.
- A separate `research-site` container that reads the Host header and shows the paired project read-only: header with progress, resources and repo link, the five tabs, task drawer with steps, tests, done-when and the thread.
- One-time import of the Reflex-VLA data from the HTML file (phases, 53 tasks, gates, decisions, test suites, phase illustrations).
- All backend logic lives in the existing NestJS backend (`backend/src/research`), Postgres, existing JWT auth.

## Non-goals

- No editing, ticking, commenting or login on the public site.
- No automatic DNS, tunnel or Coolify domain creation (manual step per subdomain; a Cloudflare API integration is a possible later addition).
- Thread entries are plain text and images only: no files, no markdown rendering, no links preview, no result tables.
- No multi-user permissions inside AutoHub (single admin, as today).
- No generic import from arbitrary files; only the Reflex-VLA importer.

## Anti-goals (a failure even if it works)

- A hidden or private project leaking on a public subdomain.
- Admin endpoints reachable without the existing login.
- Progress numbers that disagree between the admin app and the public site.
- Departing from the board's look so it no longer feels like the same design.

## Constraints

- Backend is NestJS 10 + TypeORM + Postgres, global prefix `api`, global JWT guard, `@Public()` decorator for open routes. Entities are listed explicitly in `app.module.ts`; `synchronize` is false and `migrationsRun` is true, so tables need a migration.
- Frontend admin is Next.js 14 App Router + Tailwind. Apps are entries in `apps.config.ts` and a page map in `apps/[id]/page.tsx`.
- Deployment is the Coolify docker-compose stack behind a Cloudflare tunnel (see the deploy-manual memory); a new container needs a compose service and a Coolify domain per subdomain.
- Build and tests follow the pattern of the IR module (module/service/controller with `*.spec.ts`).

## Approaches considered

- **A. `research` module in the existing backend + a new small public frontend (chosen).** One data store, one auth system, a thin public site. Cost: one extra container and the manual subdomain step.
- B. Standalone research service with its own SQLite (like Mails). Isolated, but breaks "all backend inside AutoHub", adds a second store to back up and duplicates auth.
- C. One frontend serving admin and public by hostname. Fewest containers, but the user asked for a separate frontend and it mixes public pages into the login-protected app.

The user chose A. Data is relational tables, not one JSON blob per project, because progress, ready/waiting, gate status and done counts depend on task relationships.

## Design

### Data model (Postgres, new migration)

All keyed by uuid, scoped to a project.

- `research_projects`: name, slug, summary, start_date, end_date, deadline_label and deadline_date (e.g. "IROS", 2027-03-01), repo_url, visibility (`public` | `hidden`), created_at.
- `research_phases`: project, position, name, week label, lede text, gate code, optional `art` (SVG string).
- `research_tasks`: project, phase, code (e.g. `T0.5`), title, workstream, depends_on (codes), week_start, week_end, effort_days (optional), critical, two_person flag, steps (text list), tests, done_when, gate code, decision codes, suite codes, done, done_at.
- `research_gates`: project, code, name, date, pass criteria, fallback, task codes. A gate passes when all its tasks are done (derived, as in the board).
- `research_decisions`: project, code, title, options (list), what to measure, pick rule, task codes, chosen option, notes.
- `research_suites`: project, code, title, what it covers, how it is measured, pass line, when it runs.
- `research_thread_entries`: task, body (plain text), hidden flag, created_at, edited_at.
- `research_entry_images`: entry, stored file name, mime type, size, position.
- `research_resources`: project, label, url, position.
- `research_domains`: project, hostname (unique, lowercase).

Derived values (done count, current week, next gate, days to deadline, ready vs waiting) are computed in one shared place on the backend and returned in the project summary, so admin and public cannot disagree.

### Backend (inside AutoHub)

Module `backend/src/research`, authenticated like the rest of the API (JWT):

- Projects: list, create, get, update, delete.
- Phases, tasks, gates, decisions, suites: create, update, delete, reorder where position matters. Tick/untick task sets `done` and `done_at`.
- Thread: list/add/edit/delete entries per task; add entry with one or more images (multipart; image types jpg/png/webp/gif only, size cap per image, my call: 8 MB, 10 per entry). Hide/unhide an entry.
- Settings: resources CRUD, domains add/remove (hostname validated, unique across projects), visibility, repo URL.
- Import: `POST /research/import/reflex-vla` creates the project from a bundled JSON (generated once from the HTML file, committed as a seed file, so no file upload is needed).

Images are stored on a Docker volume (`research_data:/data/research`), served by the backend with the path never taken from user input (stored under generated names).

Public read-only routes (marked `@Public()`, under `/api/public/research`):

- `GET by-host?host=` returns the project summary, phases, tasks, gates, decisions, suites, resources, if and only if the hostname is paired and the project is `public`.
- `GET tasks/:id/thread` returns non-hidden entries of a task in a public paired project.
- `GET images/:id` streams an image belonging to a non-hidden entry of a public project.
- My call: these routes also require a shared secret header (`X-Research-Site-Key`, env `RESEARCH_SITE_KEY`) that only the `research-site` container sends. The site calls the backend over the internal Docker network, so the browser never talks to the backend directly and nobody else can scrape these routes through the public `/api/` nginx path. Hidden projects return 404 (not 403) so their existence is not revealed.

### AutoHub admin UI

- New tile in `apps.config.ts` (id `research`, route `/research`, lucide icon, accent color) and a page mapped in `apps/[id]/page.tsx`.
- Project list with create and import buttons. Opening a project shows the board header (name, stats, progress bar, phase illustration) and a tab bar: Timeline, Tasks, Gates, Decisions, Test suites, plus Settings.
- Visuals ported from the HTML: stat row, Gantt timeline with today line and gate markers, phase cards with line art, task cards with tick, chips, mini progress, filters (status, workstream, critical path, search), gate cards, decision cards (pick an option, note numbers), suite cards. The drawer is kept and gains a Thread section: entry list plus a composer (text area and image picker with thumbnails).
- Editing: tasks, gates, decisions and suites can be added and edited from the UI (forms in a drawer/modal), so a project can be created without the importer.
- Settings tab: project details, repo URL, resources list, paired subdomains (add/remove, with a note showing the DNS/tunnel step still to do), visibility switch.
- Styling: the board's dark tokens (`--bg #000`, `--c1 #0c0c0c`, `--acc #8fb4ff`, Geist) scoped to the research pages so the rest of AutoHub is unchanged.

### Public site (`research-site`)

- New top-level folder `research-site/`, small Next.js app with its own Dockerfile and compose service. Server-rendered: reads the `Host` header, calls the backend with the shared key, renders the same board visuals read-only (no tick, no composer, no Settings tab).
- Unpaired or hidden host: a plain "nothing here" page.
- Shares the visual components with the admin app by copying the presentational components at first (my call; extracting a shared package is deferred until it hurts).
- Each subdomain needs a manual step: Cloudflare DNS + tunnel public hostname, and the domain added to the `research-site` resource in Coolify. Documented in the README.

### Build in two phases

1. AutoHub admin app: backend module, migration, importer, Research app UI with all tabs, threads with images, Settings (resources, repo, visibility, domain list).
2. Public site: `research-site`, public routes with shared key, compose and README changes, end-to-end check with a test hostname.

## Testing

- Backend: jest specs for service and controller logic (derived progress, gate pass rule, hostname uniqueness, image validation, public route visibility rules including hidden projects and hidden entries).
- Frontend: component tests for task card, filters, thread composer.
- Manual end-to-end on the Pi: import Reflex-VLA, tick a task, post a text+image entry, pair a hostname, view it on the public site.

## Left to the builder

- Exact table indexes and column types, DTO shapes, endpoint paths beyond those named above.
- Gantt rendering details (port from the HTML script).
- Image thumbnail generation (optional; not required).
- Which lucide icon and accent color for the tile.
- Wording of empty states and the "nothing here" page.
