# Research Archive and Task Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Research app in AutoHub (projects, five board tabs, per-task threads with images, settings) plus a separate read-only `research-site` container served on paired subdomains.

**Architecture:** A `research` NestJS module in the existing backend owns all data and logic (Postgres tables created in `onModuleInit` like the IR module, images on a Docker volume). The admin UI is a new internal app page in the existing Next.js frontend. `research-site` is a small server-rendered Next.js app that resolves the Host header to a project through key-protected public backend routes.

**Tech Stack:** NestJS 10, TypeORM, Postgres, jest (backend); Next.js 14, Tailwind, TanStack Query, axios, vitest + Testing Library (frontend); Docker Compose on Coolify.

**Spec:** `docs/superpowers/specs/2026-12-17-research-archive-design.md`

## Global Constraints

- Backend global prefix `api`; global JWT guard; open routes use `@Public()` (`backend/src/auth/decorators/public.decorator.ts`).
- TypeORM `synchronize: false`: tables are created with `CREATE TABLE IF NOT EXISTS` in an `onModuleInit` (pattern of `backend/src/ir/ir.service.ts`); entities are added to the explicit list in `backend/src/app.module.ts`.
- Image types: jpg, png, webp, gif only; max 8 MB each; max 10 per entry. Stored under generated names on `/data/research` (volume `research_data`); a client file name is never used as a path.
- Thread entries are plain text plus images only.
- Public routes live under `/api/public/research`, are `@Public()`, and require header `X-Research-Site-Key` equal to env `RESEARCH_SITE_KEY`. Hidden projects and hidden entries return 404.
- Hostnames are stored lowercase, without port or trailing dot, unique across projects.
- Design tokens (scoped to research pages): `--bg #000`, `--c1 #0c0c0c`, `--c2 #161616`, `--ln #222`, `--ln2 #383838`, `--ink #f5f5f5`, `--mut #a6a6a6`, `--dim #6e6e6e`, `--acc #8fb4ff`, font Geist. Visual reference: `C:\Users\Daham Dissanayake\Downloads\Reflex-VLA task board.html`.
- Tabs, in order: Timeline, Tasks, Gates, Decisions, Test suites (admin adds Settings).
- Tests: backend `cd backend && npx jest <path>`; frontend `cd frontend && npx vitest run <path>`.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Project with zero tasks: progress is 0 of 0 with no NaN or divide-by-zero (Task 2).
- `depends_on` naming a code that does not exist, or a cycle: task is "waiting", nothing hangs (Task 2).
- Duplicate task/gate/decision/suite code inside one project is rejected (Task 4).
- Host like `Foo.Example.com:443.` resolves the same as `foo.example.com` (Tasks 3, 7).
- Upload with wrong mime, spoofed extension, over 8 MB, or an 11th image is rejected and leaves no stray file (Task 5).
- Deleting a task, entry or project removes its image files from disk (Tasks 3, 5).
- A hidden entry's image fetched by id on the public route returns 404 (Task 7).
- Wrong or missing site key on a public route returns 401 and reveals nothing (Task 7).
- Large multipart upload is not cut off by nginx's default 1 MB limit (Task 5).

---

## Phase 1: AutoHub admin app

### Task 1: Schema, entities and module wiring

**Files:**
- Create: `backend/src/research/research.module.ts`, `backend/src/research/research-schema.service.ts`, `backend/src/research/research-schema.service.spec.ts`
- Create entities in `backend/src/research/entities/`: `project.entity.ts`, `phase.entity.ts`, `task.entity.ts`, `gate.entity.ts`, `decision.entity.ts`, `suite.entity.ts`, `thread-entry.entity.ts`, `entry-image.entity.ts`, `resource.entity.ts`, `domain.entity.ts`
- Modify: `backend/src/app.module.ts` (add `ResearchModule` and all ten entities to the `entities` array)

**Interfaces:**
- Produces: entity classes `ResearchProject, ResearchPhase, ResearchTask, ResearchGate, ResearchDecision, ResearchSuite, ThreadEntry, EntryImage, ResearchResource, ResearchDomain`, tables `research_projects, research_phases, research_tasks, research_gates, research_decisions, research_suites, research_thread_entries, research_entry_images, research_resources, research_domains` with the columns in the spec's Data model. Every child table has `project_id uuid REFERENCES research_projects(id) ON DELETE CASCADE`; `research_thread_entries.task_id` and `research_entry_images.entry_id` cascade likewise. List-valued columns (`steps`, `depends_on`, `decision_codes`, `suite_codes`, `task_codes`, `options`) are `jsonb`. `research_domains.hostname` is `UNIQUE`; `(project_id, code)` is `UNIQUE` on tasks, gates, decisions, suites.
- Entity property names are camelCase of the column names (`dependsOn`, `weekStart`, `doneWhen`, `twoPerson`, `doneAt`, `repoUrl`, `deadlineDate`, ...).

- [ ] **Step 1: Write failing test** `research-schema.service.spec.ts`: `onModuleInit` calls `ds.query` and the joined SQL matches `CREATE TABLE IF NOT EXISTS` for each of the ten table names, and matches `ON DELETE CASCADE` and `UNIQUE (project_id, code)`.
- [ ] **Step 2: Run** `npx jest src/research/research-schema.service.spec.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `ResearchSchemaService implements OnModuleInit` with the DDL, ten entities, and `ResearchModule` (`TypeOrmModule.forFeature([...all ten])`, providers `[ResearchSchemaService]`). Register in `app.module.ts`.
- [ ] **Step 4: Run** the spec, then `npx tsc --noEmit -p tsconfig.json`. Expected: PASS, no type errors.
- [ ] **Step 5: Commit** `feat(research): schema, entities and module`.

### Task 2: Derived progress (pure functions)

**Files:**
- Create: `backend/src/research/research-stats.ts`, `backend/src/research/research-stats.spec.ts`

**Interfaces:**
- Produces:
  - `type TaskLite = { code: string; done: boolean; dependsOn: string[]; critical: boolean; weekStart: number; weekEnd: number; effortDays: number | null; gate: string | null }`
  - `isReady(task: TaskLite, all: TaskLite[]): boolean` (not done and every dependency exists and is done; an unknown code or a cycle means not ready)
  - `gateStatus(gate: { code: string }, tasks: TaskLite[]): 'passed' | 'next' | 'waiting'` (passed when it has at least one task and all are done; `next` is the first non-passed gate by order, so take `gates` ordered and return statuses via `gateStatuses(gates, tasks): Record<string, ...>`)
  - `projectStats(project: { startDate: string; deadlineDate: string | null }, tasks: TaskLite[], gates: {code:string}[], today: Date): { done: number; total: number; currentWeek: number; totalWeeks: number; nextGate: string | null; daysToDeadline: number | null; effortDone: number; effortTotal: number }`

- [ ] **Step 1: Write failing tests** (names and assertions): `zero tasks gives done 0 total 0 and effort 0 of 0` ; `isReady false when dependency code unknown` ; `isReady false for a dependency cycle` ; `isReady true when all deps done and task not done` ; `gate with no tasks is not passed` ; `first non-passed gate is next, later ones waiting` ; `currentWeek clamps to 1..totalWeeks` (today before start gives 1, after end gives totalWeeks) ; `daysToDeadline is null without a deadline` ; `effortDone sums effortDays of done tasks, null counts 0`.
- [ ] **Step 2: Run** `npx jest src/research/research-stats.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the four functions; week = `floor((today - start)/7d)+1`; weeks total from start to end date.
- [ ] **Step 4: Run** the spec. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): derived progress functions`.

### Task 3: Projects, resources, domains, visibility

**Files:**
- Create: `backend/src/research/projects.service.ts`, `backend/src/research/projects.service.spec.ts`, `backend/src/research/research.controller.ts`, `backend/src/research/research.controller.spec.ts`, `backend/src/research/hostname.ts`, `backend/src/research/hostname.spec.ts`, `backend/src/research/image-storage.service.ts` (stub with `removeEntryFiles(entryIds: string[]): Promise<void>`, completed in Task 5)
- Modify: `research.module.ts` (providers, controller)

**Interfaces:**
- Consumes: entities (Task 1), `projectStats` (Task 2).
- Produces:
  - `normalizeHostname(raw: string): string` (lowercase, strip port and trailing dot, trim; throws `BadRequestException` if not a valid DNS name)
  - `ProjectsService`: `list(): Promise<ProjectSummary[]>`, `create(dto)`, `get(id): Promise<ProjectDetail>`, `update(id, dto)`, `remove(id)` (deletes entry image files first via `ImageStorageService`), `addResource(id, {label,url})`, `removeResource(id, resourceId)`, `addDomain(id, hostname)` (409/`ConflictException` if taken by any project), `removeDomain(id, domainId)`.
  - `ProjectSummary = { id, name, slug, summary, visibility, repoUrl, stats: ReturnType<typeof projectStats> }`; `ProjectDetail` adds `phases, tasks, gates, decisions, suites, resources, domains`.
  - Routes (JWT): `GET /research/projects`, `POST /research/projects`, `GET /research/projects/:id`, `PATCH /research/projects/:id`, `DELETE /research/projects/:id`, `POST /research/projects/:id/resources`, `DELETE /research/projects/:id/resources/:rid`, `POST /research/projects/:id/domains`, `DELETE /research/projects/:id/domains/:did`. DTOs validate with class-validator (`visibility` is `public|hidden`, `url` must be http/https).

- [ ] **Step 1: Write failing tests**: `normalizeHostname` cases (`Foo.Example.com:443.` → `foo.example.com`, `bad host` throws, empty throws); service: `create generates a unique slug from name`, `addDomain normalizes before saving`, `addDomain rejects a hostname already paired to another project`, `remove deletes image files before the project row`, `get returns stats from projectStats`; controller: routes delegate to the service.
- [ ] **Step 2: Run** the three specs. Expected: FAIL.
- [ ] **Step 3: Implement** per the interfaces; slug collisions get a numeric suffix.
- [ ] **Step 4: Run** the specs. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): projects, resources and domain pairing API`.

### Task 4: Phases, tasks, gates, decisions, suites

**Files:**
- Create: `backend/src/research/content.service.ts`, `content.service.spec.ts`, `content.controller.ts`, `content.controller.spec.ts`
- Modify: `research.module.ts`

**Interfaces:**
- Consumes: entities; `ProjectsService` not required.
- Produces: `ContentService` with, for each of `phase|task|gate|decision|suite`, `create(projectId, dto)`, `update(id, dto)`, `remove(id)`; plus `setTaskDone(id: string, done: boolean)` (sets `doneAt` to now or null) and `setDecisionChoice(id: string, chosen: string | null, notes: string)`.
- Routes (JWT): `POST /research/projects/:id/{phases|tasks|gates|decisions|suites}`, `PATCH|DELETE /research/{phases|tasks|gates|decisions|suites}/:id`, `POST /research/tasks/:id/done` body `{ done: boolean }`, `PUT /research/decisions/:id/choice` body `{ chosen: string|null, notes?: string }`.
- Duplicate `(project_id, code)` on create or code change → `ConflictException`. Removing a task also deletes its entries' image files (via `ImageStorageService.removeEntryFiles`).

- [ ] **Step 1: Write failing tests**: `create task with duplicate code in the same project throws Conflict`, `same code in a different project is allowed`, `setTaskDone(true) sets doneAt and false clears it`, `setDecisionChoice rejects a chosen value not in options`, `remove task removes image files of its entries first`, controller delegation.
- [ ] **Step 2: Run** the specs. Expected: FAIL.
- [ ] **Step 3: Implement** with one generic code path where possible (a small map from kind to repository) so the five kinds share create/update/remove.
- [ ] **Step 4: Run** the specs. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): board content CRUD and task tick`.

### Task 5: Threads and images

**Files:**
- Create: `backend/src/research/thread.service.ts`, `thread.service.spec.ts`, `thread.controller.ts`, `thread.controller.spec.ts`
- Modify: `backend/src/research/image-storage.service.ts` (full implementation) and create `image-storage.service.spec.ts`; `research.module.ts`; `backend/package.json` (dev dependency `@types/multer`); `nginx/nginx.conf` (add `client_max_body_size 90m;` inside `location /api/`); `docker-compose.yml` (backend env `RESEARCH_DATA_DIR: /data/research`, `RESEARCH_SITE_KEY: ${RESEARCH_SITE_KEY}`; backend volume `research_data:/data/research`; top-level volume `research_data`); `.env.example` (`RESEARCH_SITE_KEY=`)

**Interfaces:**
- Produces:
  - `ImageStorageService`: `validate(file: { mimetype: string; size: number; buffer: Buffer }): string` (returns extension; checks mime allowlist AND magic bytes for jpg/png/webp/gif; size ≤ 8 MB; throws `BadRequestException`), `save(file): Promise<string>` (writes `<uuid>.<ext>` under `RESEARCH_DATA_DIR`, returns stored name), `read(storedName): Promise<{ stream: ReadStream; mime: string }>`, `remove(storedName)`, `removeEntryFiles(entryIds: string[])`.
  - `ThreadService`: `list(taskId, includeHidden: boolean)`, `add(taskId, body: string, files: File[])` (rejects empty body with no images; max 10 files; validates all files before saving any; on failure removes files already written), `edit(entryId, body)` (sets `editedAt`), `setHidden(entryId, hidden)`, `remove(entryId)` (removes files then rows), `addImages(entryId, files)` (same 10 cap counting existing).
  - Routes (JWT): `GET /research/tasks/:id/thread`, `POST /research/tasks/:id/thread` (multipart: field `body`, files `images`, uses `FilesInterceptor('images', 10)` with memory storage and `limits.fileSize` 8 MB), `PATCH /research/entries/:id`, `POST /research/entries/:id/hide` body `{hidden}`, `DELETE /research/entries/:id`, `GET /research/images/:id` (streams with stored mime, `Cache-Control: private`).

- [ ] **Step 1: Write failing tests**: storage: `rejects text/html mime`, `rejects png mime with non-png bytes`, `rejects file over 8 MB`, `accepts a real 1x1 png` (embed the bytes), `saved name is a uuid plus extension, ignoring client file name`; thread: `rejects an entry with empty body and no images`, `rejects an 11th image counting existing ones`, `one invalid file means no files are written`, `remove deletes files then rows`, `list excludes hidden entries unless includeHidden`.
- [ ] **Step 2: Run** the specs. Expected: FAIL.
- [ ] **Step 3: Implement** per the interfaces. Magic bytes: PNG `89 50 4E 47`, JPEG `FF D8 FF`, GIF `GIF8`, WEBP `RIFF....WEBP`.
- [ ] **Step 4: Run** the specs and `npx tsc --noEmit -p tsconfig.json`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): task threads with image uploads`.

### Task 6: Reflex-VLA importer

**Files:**
- Create: `backend/scripts/extract-reflex.mjs` (one-off: reads the HTML, evaluates its `WS`, `PH`, `TK`, `GT`, `X` (decisions), `SU`, and `ART` arrays, writes JSON), `backend/src/research/seed/reflex-vla.json` (generated and committed), `backend/src/research/import.service.ts`, `import.service.spec.ts`
- Modify: `research.controller.ts` (route), `research.module.ts`, `backend/tsconfig.json` or `nest-cli.json` if needed so the JSON is copied to `dist` (`resolveJsonModule` / assets)

**Interfaces:**
- Produces: `ImportService.importReflexVla(): Promise<ProjectDetail>`; route `POST /research/import/reflex-vla` (JWT). Mapping: `PH[i]` → phase (`n`→name, `w`→week label, `l`→lede, `g`→gate code, `ART[i]`→`art`), `TK` entries → tasks (`id`→code, `p`→phase index, `t`→title, `ws`→workstream, `dep`→dependsOn, `a`/`b`→weekStart/weekEnd, `d`→effortDays, `cr`→critical, `two`→twoPerson, `g`→gate, `x`→decisionCodes, `su`→suiteCodes, `st`→steps, `te`→tests, `dw`→doneWhen), `GT` → gates (`dt` array `[y,m0,d]` → date), `X` → decisions (`o`→options, `h`→measure, `r`→pickRule, `k`→taskCodes), `SU` → suites. Project: name `Reflex-VLA`, start 2026-12-14, end 2027-03-14, deadline label `IROS`, deadline date 2027-03-01, visibility `hidden`.
- Importing when a project slug `reflex-vla` exists throws `ConflictException`.

- [ ] **Step 1: Run** the extractor against the HTML file (path passed as argument); check the JSON has 53 tasks, 6 phases and the gate and decision counts of the HTML. Expected: counts printed and match.
- [ ] **Step 2: Write failing tests**: `importReflexVla creates 53 tasks with codes from the seed`, `maps depends_on codes and gate codes`, `second import throws Conflict`, `every dependsOn code in the seed exists` (data integrity over the JSON).
- [ ] **Step 3: Run** `npx jest src/research/import.service.spec.ts`. Expected: FAIL.
- [ ] **Step 4: Implement** `ImportService` in one transaction.
- [ ] **Step 5: Run** the spec and `npm run build`; confirm `dist/research/seed/reflex-vla.json` exists. Expected: PASS.
- [ ] **Step 6: Commit** `feat(research): Reflex-VLA seed importer`.

### Task 7: Public read-only routes

**Files:**
- Create: `backend/src/research/public.controller.ts`, `public.controller.spec.ts`, `site-key.guard.ts`, `site-key.guard.spec.ts`, `public.service.ts`, `public.service.spec.ts`
- Modify: `research.module.ts`

**Interfaces:**
- Consumes: `normalizeHostname`, `ProjectsService.get`, `ThreadService.list`, `ImageStorageService.read`.
- Produces: `SiteKeyGuard` (compares `X-Research-Site-Key` to `RESEARCH_SITE_KEY` with `timingSafeEqual`; env unset means always reject; 401 otherwise). `PublicService`: `byHost(host: string): Promise<ProjectDetail>` (404 when host unpaired or project hidden; returns no domain list), `thread(taskId: string)` (404 unless task's project is public; excludes hidden entries), `image(imageId: string)` (404 unless project public and entry not hidden). Routes, all `@Public() @UseGuards(SiteKeyGuard)`: `GET /public/research/by-host?host=`, `GET /public/research/tasks/:id/thread`, `GET /public/research/images/:id`.

- [ ] **Step 1: Write failing tests**: guard: `rejects missing header`, `rejects wrong key`, `rejects when env unset even with empty header`, `accepts matching key`; service: `byHost normalizes Foo.Example.com:443.`, `byHost 404 for hidden project`, `byHost 404 for unknown host`, `byHost response has no domains field`, `thread omits hidden entries`, `thread 404 for a task of a hidden project`, `image 404 for an image of a hidden entry`.
- [ ] **Step 2: Run** the specs. Expected: FAIL.
- [ ] **Step 3: Implement** per the interfaces.
- [ ] **Step 4: Run** the specs plus the full backend suite `npx jest`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): key-protected public read routes`.

### Task 8: Frontend foundation (types, hooks, theme, tile)

**Files:**
- Create: `frontend/src/lib/research/types.ts`, `frontend/src/lib/research/api.ts` (imports `api` from `@/lib/api`), `frontend/src/lib/hooks/useResearch.ts`, `frontend/src/lib/research/derive.ts`, `derive.test.ts`, `frontend/src/components/research/research.css` (the tokens, scoped under `.rs`), `frontend/src/components/research/AuthImage.tsx`, `AuthImage.test.tsx`, `frontend/src/app/(app)/research/page.tsx` (stub rendering `<ResearchApp />` placeholder)
- Modify: `frontend/src/app/(app)/apps/apps.config.ts` (add entry `{ id: 'research', name: 'Research', description: 'Research projects, task threads and an archive of the work.', url: '/research', lucideIcon: 'FlaskConical', color: '#8fb4ff' }`), `frontend/src/app/(app)/apps/[id]/page.tsx` (map `research` to the page), `frontend/src/app/globals.css` or the page layout to import the CSS and Geist font

**Interfaces:**
- Produces: TS types mirroring `ProjectSummary`, `ProjectDetail`, task, gate, decision, suite, entry, image, resource, domain; hooks `useProjects()`, `useProject(id)`, `useResearchActions()` (mutations for every route in Tasks 3 to 6 invalidating `['research', ...]` keys); `deriveReady(task, tasks): boolean` and `gateState(...)` in `derive.ts` that match the backend's `isReady` and `gateStatuses` rules; `<AuthImage imageId alt />` fetches `/api/research/images/:id` with the axios instance as a blob, shows an object URL, revokes it on unmount.

- [ ] **Step 1: Write failing tests**: `derive.test.ts` (same cases as Task 2: unknown dep, cycle, zero tasks); `AuthImage.test.tsx` (mock `api.get`, asserts an `<img>` with the blob URL appears and `URL.revokeObjectURL` is called on unmount).
- [ ] **Step 2: Run** `npx vitest run src/lib/research src/components/research`. Expected: FAIL.
- [ ] **Step 3: Implement** the files above.
- [ ] **Step 4: Run** the tests and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): frontend foundation and app tile`.

### Task 9: Project list, board shell, header and tabs

**Files:**
- Create: `frontend/src/components/research/ResearchApp.tsx`, `ProjectList.tsx`, `ProjectBoard.tsx`, `BoardHeader.tsx`, `Tabs.tsx`, with `ProjectList.test.tsx`, `ProjectBoard.test.tsx`
- Modify: `frontend/src/app/(app)/research/page.tsx`

**Interfaces:**
- Consumes: hooks from Task 8.
- Produces: `<ProjectBoard projectId />` with tab state in the URL query (`?tab=tasks`), default `timeline`; `<BoardHeader project />` showing the stat row (done of total, week of N, next gate, days to deadline) and the progress bar exactly as the HTML header (illustration omitted when no phase art). `ProjectList` has "New project" (name, start, end, deadline fields) and "Import Reflex-VLA" (calls the import route, hidden when a `reflex-vla` project already exists).

- [ ] **Step 1: Write failing tests**: `ProjectList shows projects and an Import Reflex-VLA button only when none has slug reflex-vla`, `ProjectBoard renders the five tabs plus Settings and switches panel on click`, `BoardHeader shows 0 / 0 for a project with no tasks`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the components with the board's CSS classes (`.stats`, `.stat`, `.bar`, `.nav` sticky tab strip) in `research.css`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): project list, board shell and header`.

### Task 10: Tasks tab and task drawer (without thread)

**Files:**
- Create: `frontend/src/components/research/TasksTab.tsx`, `TaskCard.tsx`, `TaskDrawer.tsx`, `TaskFilters.tsx`, with `TasksTab.test.tsx`, `TaskCard.test.tsx`

**Interfaces:**
- Consumes: `deriveReady`, `useResearchActions().setTaskDone`.
- Produces: `<TasksTab project />` (phase cards with line art when `art` exists, then task cards grouped by phase; filters All / Ready now / Waiting, workstream segments, critical-path toggle, search over title, steps and code; the count line); `<TaskCard task ready onOpen onToggle />` (tick button with `aria-pressed`, id, week range, title, chips for critical and gate, "waiting on" line); `<TaskDrawer task onClose />` showing steps, tests, done-when and a `children` slot for the thread (Task 11). Drawer open state in the URL (`?task=T0.5`).

- [ ] **Step 1: Write failing tests**: `Ready now filter hides tasks with unmet dependencies and done tasks`, `search matches text inside steps`, `clicking the tick calls setTaskDone with the toggled value`, `opening a card shows steps, tests and done-when`, `empty filter result shows the empty message`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** reproducing the HTML's card and drawer styles.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): tasks tab and drawer`.

### Task 11: Thread UI in the drawer

**Files:**
- Create: `frontend/src/components/research/Thread.tsx`, `Composer.tsx`, `ThreadEntry.tsx`, with `Thread.test.tsx`, `Composer.test.tsx`
- Modify: `TaskDrawer.tsx` (render `<Thread taskId />` in the slot)

**Interfaces:**
- Consumes: `useResearchActions().addEntry({ taskId, body, files })` (multipart `FormData`), `editEntry`, `hideEntry`, `deleteEntry`; `<AuthImage>`.
- Produces: `<Thread taskId />` listing entries newest first with timestamp (uses `TimezoneContext`), text with preserved line breaks (rendered as text, never HTML), image thumbnails (click enlarges), edit, hide/unhide and delete (delete confirmed). `<Composer onSubmit />`: textarea, image picker with thumbnails and remove buttons, client-side checks mirroring the server (type, 8 MB, 10 max) with inline messages, disabled when body empty and no images.

- [ ] **Step 1: Write failing tests**: `Composer blocks a 9 MB file and shows a message`, `Composer blocks an 11th image`, `Composer submit is disabled when empty`, `Thread renders newest entry first`, `entry text containing <script> renders as text`, `hidden entries show a Hidden badge in admin`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the components.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): task threads UI`.

### Task 12: Timeline tab

**Files:**
- Create: `frontend/src/components/research/TimelineTab.tsx`, `timelineLayout.ts`, `timelineLayout.test.ts`, `TimelineTab.test.tsx`

**Interfaces:**
- Produces: `layoutBars(tasks, totalWeeks): { code: string; leftPct: number; widthPct: number; state: 'todo'|'critical'|'done'|'milestone' }[]` (left = `(weekStart-1)/totalWeeks*100`, width = `(weekEnd-weekStart+1)/totalWeeks*100`, milestone when `effortDays` is 0 or null and start equals end); `<TimelineTab project />` with week header, phase rows, bars colored as the legend (to do grey, critical `--acc`, done `--ink`), gate dashed markers, today line, deadline marker; clicking a bar or label opens the task drawer.

- [ ] **Step 1: Write failing tests**: `layoutBars computes left and width for W2 to W4 of 13`, `done wins over critical for state`, `week range beyond totalWeeks is clamped`, `TimelineTab click on a bar sets ?task=`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** per the HTML's `.tl-*` styles; wrap in a horizontal scroll container.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): timeline tab`.

### Task 13: Gates, Decisions, Test suites tabs

**Files:**
- Create: `frontend/src/components/research/GatesTab.tsx`, `DecisionsTab.tsx`, `SuitesTab.tsx`, with one `.test.tsx` each

**Interfaces:**
- Produces: `GatesTab` (cards with state passed/next/waiting from `gateState`, task links `lk` chips opening the drawer, fallback text); `DecisionsTab` (option buttons that call `setDecisionChoice`, notes textarea saved on blur, chosen option highlighted, task links); `SuitesTab` (cards with covers, how measured, pass line, when it runs).

- [ ] **Step 1: Write failing tests**: `Gate with all tasks done renders as passed`, `first unpassed gate is marked next`, `choosing a decision option calls setDecisionChoice with it`, `clicking the chosen option again clears it`, `SuitesTab renders one card per suite`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the three tabs.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): gates, decisions and test suites tabs`.

### Task 14: Editing forms

**Files:**
- Create: `frontend/src/components/research/EditDrawer.tsx`, `forms/TaskForm.tsx`, `forms/GateForm.tsx`, `forms/DecisionForm.tsx`, `forms/SuiteForm.tsx`, `forms/PhaseForm.tsx`, with `TaskForm.test.tsx`
- Modify: each tab to add "Add" and "Edit" buttons (tasks per phase, gates, decisions, suites) and delete with confirmation

**Interfaces:**
- Produces: forms posting through `useResearchActions()` create/update/remove; `TaskForm` fields: code, title, phase, workstream, depends on (multi-select of existing codes), weeks, effort days, critical, two-person, gate, steps (one per line), tests, done-when. Server `Conflict` for a duplicate code is shown inline on the code field.

- [ ] **Step 1: Write failing tests**: `TaskForm splits steps textarea into an array by line, dropping blanks`, `TaskForm shows the server's duplicate-code message on the code field`, `TaskForm depends-on options exclude the task itself`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the forms and wire the buttons.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): edit forms for board content`.

### Task 15: Settings tab

**Files:**
- Create: `frontend/src/components/research/SettingsTab.tsx`, `SettingsTab.test.tsx`

**Interfaces:**
- Produces: sections Project details (name, summary, dates, deadline), Repository link, Resources (label, URL list with add and remove), Subdomains (add and remove hostname; shows the normalized value and a note: add the DNS record, tunnel public hostname and Coolify domain for `research-site` by hand), Visibility switch (public or hidden, with a warning that public means anyone with the subdomain URL can read it), Danger zone (delete project with typed-name confirmation).

- [ ] **Step 1: Write failing tests**: `adding hostname Foo.Example.com:443 sends it and displays the server's normalized value`, `shows the server's conflict message when the host is taken`, `switching to public asks for confirmation first`, `delete requires typing the project name`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the tab.
- [ ] **Step 4: Run** the tests, then the full frontend suite `npx vitest run` and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(research): project settings tab`.

---

## Phase 2: Public site

### Task 16: `research-site` app

**Files:**
- Create under `research-site/`: `package.json`, `tsconfig.json`, `next.config.js` (`output: 'standalone'`), `Dockerfile` (copy of `frontend/Dockerfile`), `src/lib/backend.ts`, `src/lib/host.ts`, `src/lib/host.test.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/img/[id]/route.ts`, `src/app/thread/[taskId]/route.ts`, `src/components/` (copies of the presentational pieces from `frontend/src/components/research`: header, tabs, tasks, timeline, gates, decisions, suites, drawer, read-only thread), `vitest.config.ts`, tests

**Interfaces:**
- Produces: `resolveHost(headers: Headers): string` (prefers `x-forwarded-host` first value, falls back to `host`, normalized the same way as the backend); `backend.ts` `fetchByHost(host)`, `fetchThread(taskId)`, `fetchImage(id)` calling `http://backend:4000/api/public/research/...` (base from env `BACKEND_URL`) with header `X-Research-Site-Key` from env `RESEARCH_SITE_KEY`. Route handlers `/img/[id]` and `/thread/[taskId]` proxy to the backend so the browser never sees the key. `page.tsx` is server-rendered, `revalidate = 30`; backend 404 renders a plain "Nothing here" page. Components are copies stripped of mutation hooks (no tick, no composer, no edit, no Settings tab); thread entries fetched on drawer open.

- [ ] **Step 1: Write failing tests**: `resolveHost prefers x-forwarded-host and strips port and trailing dot`, `resolveHost falls back to host`, `fetchByHost sends the site key header` (mock fetch), `page renders Nothing here when the backend returns 404`, `read-only task card has no tick control`.
- [ ] **Step 2: Run** `cd research-site && npx vitest run`. Expected: FAIL.
- [ ] **Step 3: Implement** the app; the image route streams the backend response with its content type and `Cache-Control: public, max-age=300`.
- [ ] **Step 4: Run** the tests and `npm run build`. Expected: PASS, build succeeds.
- [ ] **Step 5: Commit** `feat(research-site): read-only public board`.

### Task 17: Deployment wiring and docs

**Files:**
- Modify: `docker-compose.yml` (service `research-site`: `build: ./research-site`, env `BACKEND_URL: http://backend:4000`, `RESEARCH_SITE_KEY: ${RESEARCH_SITE_KEY}`, `depends_on: [backend]`, `restart: unless-stopped`), `.env.example`, `README.md` (service table row, architecture note, and a "Pairing a subdomain" section: Settings pairing, then Cloudflare DNS CNAME to the tunnel, tunnel public hostname to the Coolify proxy, Coolify domain added to the `research-site` resource, set `RESEARCH_SITE_KEY` in Coolify), and the deploy memory file note if the deploy steps change (follow `autohub-deploy-manual.md`)

- [ ] **Step 1:** Run `docker compose config` with a dummy env file. Expected: valid, `research-site` and `research_data` present.
- [ ] **Step 2:** Edit the files above.
- [ ] **Step 3:** Run `docker compose build backend research-site` where Docker is available; otherwise report that it was not run. Expected: both build.
- [ ] **Step 4: End-to-end check** (manual, on the Pi or locally): import Reflex-VLA, tick a task, post a text and image entry, pair a test hostname, set public, then `curl -H "Host: <hostname>" http://localhost:<site-port>/` shows the board and the thread; set hidden and the same request shows "Nothing here"; `curl` the backend public route without the key returns 401.
- [ ] **Step 5: Commit** `chore(research): compose service, env and docs`.

---

## Self-review notes

- Spec coverage: data model (T1), derived stats (T2), projects/resources/domains/visibility (T3), content CRUD and manual creation (T4, T14), threads and images with limits (T5, T11), importer (T6), public routes and key (T7), admin tabs and drawer (T9 to T13), settings (T15), public site (T16), deploy and manual subdomain docs (T17), nginx upload limit (T5).
- Phase 1 delivers a working admin app on its own; Phase 2 depends only on the Task 7 routes.
