# IR Universal Remote Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Learn IR signals from any remote via a VS1838B, store them under a remote name and button label, and replay them through an IR LED from AutoHub.

**Architecture:** A NestJS `ir` module owns `/dev/lirc*`, shells out to `ir-ctl`, and stores raw pulse/space timings in Postgres. The Plugins page gets two entries, IR Learn and IR Remote, each opening a dedicated panel that calls the `ir` REST API.

**Tech Stack:** NestJS 10, TypeORM (postgres, `synchronize: false`), Jest, Next.js frontend, `ir-ctl` (apk `v4l-utils`), Raspberry Pi 5 `gpio-ir` / `gpio-ir-tx` overlays.

**Spec:** `docs/superpowers/specs/2026-12-16-ir-universal-remote-design.md`

## Global Constraints

- RX = GPIO18 (pin 12) via `dtoverlay=gpio-ir,gpio_pin=18`; TX = GPIO17 (pin 11) via `dtoverlay=gpio-ir-tx,gpio_pin=17`.
- Store raw alternating pulse/space microseconds plus `carrier_hz` (default 38000); no protocol decoding.
- Tables `ir_remotes(id, name)` and `ir_buttons(id, remote_id, label, carrier_hz, timings jsonb)`, created with `CREATE TABLE IF NOT EXISTS` on module init (repo has no migrations).
- All `/ir/*` endpoints are JWT protected (global guard already applies).
- One device operation at a time (mutex); RX and TX are separate devices.
- Follow existing patterns in `backend/src/plugins/` and `frontend/src/components/plugins/`.

## Review Focus

- Learn times out with no signal: returns 408-style error, mutex released.
- `ir-ctl` or `/dev/lirc*` missing: clear error, not a crash.
- Duplicate remote name or empty/oversized timings: rejected with 400.
- Send while a learn is running: rejected as busy, not queued silently.
- Delete remote removes its buttons.

## File Structure

- `backend/src/ir/ir.module.ts`, `ir.controller.ts`, `ir.service.ts`: REST + storage.
- `backend/src/ir/ir-device.service.ts`: wraps `ir-ctl`, mutex, parse/format timings.
- `backend/src/ir/entities/ir-remote.entity.ts`, `ir-button.entity.ts`.
- `frontend/src/app/(app)/plugins/ir/` panels, `frontend/src/lib/hooks/useIr.ts`.
- `backend/Dockerfile`, `docker-compose.yml`, `backend/src/seed.ts`/plugin manifests for the two entries.

### Task 1: Pi setup and device passthrough

**Files:** Modify `backend/Dockerfile`, `docker-compose.yml`; Pi `/boot/firmware/config.txt`.

**Interfaces:** Produces: env `IR_RX_DEVICE` (default `/dev/lirc0`) and `IR_TX_DEVICE` (default `/dev/lirc1`) available in the backend container.

- [ ] **Step 1:** On the Pi (over SSH, `dama@autohub.local`): back up `config.txt`, append the two overlay lines, `sudo apt install -y v4l-utils`, reboot.
- [ ] **Step 2:** Verify `ls /dev/lirc*` shows two devices; run `ir-ctl -f -d /dev/lirc0` and `-d /dev/lirc1` to see which is rx and tx; set `IR_RX_DEVICE` / `IR_TX_DEVICE` accordingly.
- [ ] **Step 3:** Add `v4l-utils` to the Dockerfile `apk add` line; add `devices:` for both lirc nodes plus the `IR_*_DEVICE` env to the backend service.
- [ ] **Step 4:** Rebuild backend; `docker exec <backend> ir-ctl --features -d $IR_TX_DEVICE` succeeds.
- [ ] **Step 5:** Commit `chore(ir): lirc overlays, ir-ctl and device passthrough`.

### Task 2: Device service (ir-ctl wrapper)

**Files:** Create `backend/src/ir/ir-device.service.ts`; Test `backend/src/ir/ir-device.service.spec.ts`.

**Interfaces:** Produces `IrDeviceService` with `learn(timeoutMs?: number): Promise<number[]>` and `send(timings: number[], carrierHz: number): Promise<void>`; throws `RequestTimeoutException` on no signal, `ConflictException('IR device busy')` if an operation is running, `ServiceUnavailableException` if `ir-ctl`/device is missing.

- [ ] **Step 1:** Write failing tests with `child_process.spawn` mocked: `parses ir-ctl "pulse N / space N" output into number[]`, `rejects with busy when learn is running`, `releases the mutex after timeout`, `send writes "+N -N" scancode file and passes --carrier`.
- [ ] **Step 2:** Run `npx jest src/ir/ir-device.service.spec.ts`; expect FAIL (module missing).
- [ ] **Step 3:** Implement the service: `learn` runs `ir-ctl -r -d $IR_RX_DEVICE --one-shot -1`; `send` writes a temp file of `+pulse -space` lines and runs `ir-ctl -d $IR_TX_DEVICE --carrier=<hz> --send=<file>`; guarded by a boolean mutex in try/finally.
- [ ] **Step 4:** Rerun; expect PASS. Commit `feat(ir): ir-ctl device service`.

### Task 3: Storage and REST API

**Files:** Create `ir.module.ts`, `ir.controller.ts`, `ir.service.ts`, entities; Modify `backend/src/app.module.ts` (import `IrModule`, add entities); Test `ir.service.spec.ts`, `ir.controller.spec.ts`.

**Interfaces:** Consumes `IrDeviceService`. Produces: `GET /ir/remotes` (remotes with buttons), `POST /ir/remotes {name}`, `DELETE /ir/remotes/:id`, `POST /ir/learn` -> `{timings:number[]}`, `POST /ir/remotes/:id/buttons {label, timings, carrierHz?}`, `DELETE /ir/buttons/:id`, `POST /ir/buttons/:id/send {repeat?: number}` (repeat 1 to 20).

- [ ] **Step 1:** Write failing tests: `creates remote and rejects duplicate name (400)`, `rejects empty or >2000-entry timings`, `delete remote cascades buttons`, `send loads button and calls device.send repeat times`, `learn passes through device timeout error`.
- [ ] **Step 2:** Run tests; expect FAIL.
- [ ] **Step 3:** Implement entities, `onModuleInit` running the two `CREATE TABLE IF NOT EXISTS` statements (`ir_buttons.remote_id` FK `ON DELETE CASCADE`), service and controller with class-validator DTOs.
- [ ] **Step 4:** Rerun; expect PASS. Commit `feat(ir): remotes/buttons storage and REST API`.

### Task 4: Plugin entries and frontend panels

**Files:** Create two plugin manifests (`ir-learn`, `ir-remote`) following `backend/plugins/host-control/manifest.json` and seeded as in `seed.ts`; Create `frontend/src/lib/hooks/useIr.ts`, `frontend/src/components/ir/LearnPanel.tsx`, `RemotePanel.tsx`; Modify `frontend/src/app/(app)/plugins/page.tsx` and `PluginCard.tsx` so these two slugs open their panels; Test `LearnPanel.test.tsx`, `RemotePanel.test.tsx`.

**Interfaces:** Consumes the Task 3 endpoints via `useIr()` (`remotes`, `learn()`, `saveButton()`, `sendButton(id, repeat)`, `createRemote()`, `deleteRemote()`, `deleteButton()`).

- [ ] **Step 1:** Write failing tests: `LearnPanel disables Save until a capture exists`, `LearnPanel shows "no signal" on learn timeout`, `RemotePanel renders a tab per remote and a button per recorded signal`, `RemotePanel click calls sendButton(id,1)` and `holding calls it repeatedly`.
- [ ] **Step 2:** Run `npx vitest`/project test command; expect FAIL.
- [ ] **Step 3:** Implement hook and panels matching existing plugin component styling; hold-to-repeat uses a 150 ms interval while pressed.
- [ ] **Step 4:** Rerun; expect PASS. Commit `feat(ir): IR Learn and IR Remote plugin panels`.

### Task 5: Hardware end-to-end check

- [ ] **Step 1:** After wiring per the spec, run `pinctrl get 17,18` and confirm functions match the overlays.
- [ ] **Step 2:** From the UI, learn a button from a real remote; confirm timings saved.
- [ ] **Step 3:** Send it; confirm the target device reacts (phone camera shows the LED glow). If weak, change R1 to two 10k in parallel.
- [ ] **Step 4:** Commit any fixes.

## Self-Review

Spec coverage: Pi setup (T1), storage/API (T3), learn/send (T2), plugins and UI (T4), hold-repeat (T3/T4), hardware check (T5). Types: `timings: number[]`, `carrierHz` used consistently.
