# IR iPhone Access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Press recorded IR buttons from iPhone Shortcuts, anywhere, using a revocable key.

**Architecture:** The backend `ir` module gains a hashed single access key and one public, key-guarded press endpoint. The existing IR Remote panel gains an iPhone view to manage the key and copy links. nginx and compose need no changes: `/api/` is already proxied.

**Tech Stack:** NestJS 10, TypeORM/Postgres, Jest; Next.js, React Query, Vitest. No new dependencies.

**Spec:** docs/superpowers/specs/2026-12-23-ir-iphone-access-design.md

## Global Constraints

- Header `X-IR-Key`; key is `ir_` + 32 random bytes base64url; store only the SHA-256 hash; never log the key.
- The key grants `POST /api/public/ir/buttons/:id/press` and nothing else.
- `synchronize: false`: create tables with `CREATE TABLE IF NOT EXISTS` on module init.
- Work on branch `feat/ir-iphone-access`.

## Review Focus

1. Panel opened at a local `http://` address: warn that copied links may not work away from home (Task 3).
2. Two quick taps: the second waits, not fails (Task 1).
3. Button deleted after its Shortcut was made: 404 with a readable message (Task 1).
4. Key replaced while an old Shortcut still uses it: 401 (Task 2).
5. Malformed button id in a pasted link: 400, not a database 500 (Task 2).

---

### Task 1: Press with waiting

**Files:** Modify `backend/src/ir/ir.service.ts`; Test `backend/src/ir/ir.service.spec.ts`

**Interfaces:** Produces `IrService.press(buttonId: string): Promise<{ message: string }>`

- [ ] **Step 1: Write failing tests**
  - `press sends once and names the button`: remote `AC`, button `Up` -> `{ message: 'AC Up sent' }`, `device.send` called once.
  - `press waits while the device is busy`: `device.send` rejects `ConflictException` twice then resolves; `press` resolves, 3 calls (fake timers).
  - `press gives up after 3 seconds`: always `ConflictException` -> rejects `ConflictException`.
  - `press does not retry other errors`: `ServiceUnavailableException` -> rejects after 1 call.
  - `press on a deleted button`: rejects `NotFoundException('Button not found')`.
- [ ] **Step 2:** `cd backend && npx jest src/ir/ir.service` -> the new tests FAIL
- [ ] **Step 3: Implement `press`.** Retry only `ConflictException`, every 150 ms, 3000 ms total. Leave `send` unchanged so hold-to-repeat in the panel behaves as today.
- [ ] **Step 4:** Same command -> PASS
- [ ] **Step 5:** Commit `feat(ir): press that waits for a busy device`

### Task 2: Access key and public endpoint

**Files:**
- Create in `backend/src/ir/`: `entities/ir-access-key.entity.ts`, `ir-access.service.ts`, `ir-key.guard.ts`, `ir-public.controller.ts`
- Modify: `backend/src/ir/ir.module.ts`, `backend/src/ir/ir.controller.ts`, `backend/src/app.module.ts` (entities list)
- Test: `ir-access.service.spec.ts`, `ir-public.controller.spec.ts`, existing `ir.controller.spec.ts`

**Interfaces:**
- Consumes: `IrService.press`
- Produces:
  - Table `ir_access_key(id int PRIMARY KEY CHECK (id = 1), key_hash varchar NOT NULL, created_at timestamptz NOT NULL, last_used_at timestamptz)`
  - `IrAccessService`: `status(): Promise<{ active: boolean; createdAt: Date | null; lastUsedAt: Date | null }>`, `create(): Promise<{ key: string }>`, `revoke(): Promise<void>`, `verify(key: string | undefined): Promise<boolean>`
  - Login-protected: `GET /api/ir/key`, `POST /api/ir/key`, `DELETE /api/ir/key` (204)
  - Public: `POST /api/public/ir/buttons/:id/press` (200)

- [ ] **Step 1: Write failing tests**
  - `create returns the key once and stores only its hash`: key matches `/^ir_[A-Za-z0-9_-]{43}$/`; the saved row does not contain it.
  - `verify`: true for the current key and updates `last_used_at`; false for undefined, wrong, replaced and revoked keys.
  - `status` never includes the key or hash.
  - Over HTTP (supertest, mocked services): no key -> 401; wrong key -> 401; good key -> 200 with the message; id `abc` -> 400; good key never reaches `press` for a bad id.
  - The three `/ir/key` handlers carry no `@Public()` metadata.
- [ ] **Step 2:** `cd backend && npx jest src/ir` -> the new tests FAIL
- [ ] **Step 3: Implement.** Compare hashes with `timingSafeEqual`. Public controller uses `@Public()`, `@UseGuards(IrKeyGuard)`, `ParseUUIDPipe`, and the app's default rate limit.
- [ ] **Step 4:** `npx jest && npm run build` -> all PASS, build clean
- [ ] **Step 5:** Commit `feat(ir): revocable key and public press endpoint`

### Task 3: iPhone panel

**Files:**
- Create: `frontend/src/components/ir/IphonePanel.tsx`, `IphonePanel.test.tsx`
- Modify: `frontend/src/components/ir/RemotePanel.tsx`, `RemotePanel.test.tsx`, `frontend/src/lib/hooks/useIr.ts`

**Interfaces:**
- Consumes: the `/api/ir/key` routes
- Produces: `useIrKey()` query, `useIrKeyActions(): { create, revoke }` mutations, `<IphonePanel remotes={IrRemoteInfo[]} onBack={() => void} />`

- [ ] **Step 1: Write failing tests**
  - RemotePanel: `iPhone` opens the panel; Back returns to the buttons.
  - No key: shows `Create key`. Active key: shows created/last used, `Replace key` and `Cancel key`; both ask for confirmation first.
  - After creating: the key is visible with Copy and the text `Copy this now. It won't be shown again.`
  - Each button lists `AC Up` and the link `<origin>/api/public/ir/buttons/<id>/press` in a selectable read-only field; Copy writes exactly that link.
  - Clipboard failure: shows `Couldn't copy. Select the text instead.`
  - Non-https origin: shows `Open AutoHub at its public https address before copying links.`
- [ ] **Step 2:** `cd frontend && npx vitest run src/components/ir` -> the new tests FAIL
- [ ] **Step 3: Implement**, styled like RemotePanel, with these setup steps in the panel:
  1. In Shortcuts, tap + and add "Get Contents of URL".
  2. Paste the button's link as the URL.
  3. Set Method to POST and add a header: `X-IR-Key`, with your key as the value.
  4. Name it, for example "AC Up". That name is what you say to Siri.
  5. Add it to your Home Screen. For the next button, duplicate it and change the link and name.
- [ ] **Step 4:** `npx vitest run src/components/ir && npm run lint && npm run build` -> all clean
- [ ] **Step 5:** Commit `feat(ir): iPhone access panel`

### Task 4: Docs, deploy, real check

**Files:** Modify `README.md`

- [ ] **Step 1:** Add a short "IR buttons from iPhone" README section: setup, cancelling the key, known limits. Commit.
- [ ] **Step 2:** Merge, then deploy `backend` and `frontend` with the manual Pi procedure (needs SSH access). Confirm both containers are healthy and `/dev/lirc0`, `/dev/lirc1` are still passed through.
- [ ] **Step 3:** Through the public address: no key -> 401; with the key -> 200 and the AC responds. A Cloudflare challenge page here means a rule is needed for `/api/public/ir/`.
- [ ] **Step 4:** Owner builds one Shortcut and tests it on mobile data with Wi-Fi off.
