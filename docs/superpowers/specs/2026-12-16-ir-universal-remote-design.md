# IR Universal Remote (Learn + Remote plugins) Design

**Date:** 2026-12-16
**Status:** Approved (conversation, 2026-12-16)

## Intent and why

The owner wants a learning universal remote on the AutoHub Raspberry Pi 5. Point any
existing remote at a VS1838B receiver, press a button, give the capture a remote name
tag and a button name, and later click that button in AutoHub to replay it through an
IR LED. Works for any device (TV, AC, fan) without knowing its protocol.

## Goals / non-goals / anti-goals

- Goals: learn from any remote, store, replay on click, repeat-on-hold for volume style buttons.
- Non-goals (now): scheduling/automation of buttons, importing code databases, protocol decoding UI.
- Anti-goal: a design that only works for a few protocols, or that can brick the Pi's other services.

## Hardware (decided)

- VS1838B: VCC -> pin 1 (3V3), GND -> pin 9, OUT -> GPIO18 (pin 12).
- IR LED: pin 2 (5V) -> 100 ohm -> LED anode; LED cathode -> BC548 collector;
  emitter -> GND (pin 9); GPIO17 (pin 11) -> 10k -> base.

## Approaches considered

- A. Two plugins sharing a file: simple, but no shared state or device ownership, and plugins cannot render dynamic button grids.
- B. **Chosen.** Backend `ir` module owns the devices and data; two plugin entries sit on top with dedicated UI.
- C. `ir-ctl` via throwaway Docker containers (host-control style): slow per click, no live capture.

## Design

1. **Pi setup:** add `dtoverlay=gpio-ir,gpio_pin=18` and `dtoverlay=gpio-ir-tx,gpio_pin=17` to
   `/boot/firmware/config.txt`, reboot, verify `/dev/lirc0` (rx) and `/dev/lirc1` (tx; numbering confirmed with `ir-ctl -f`).
2. **Container:** backend image gets `v4l-utils` (provides `ir-ctl`); `docker-compose.yml` passes
   both lirc devices into the backend and adds the host `video`/lirc group via `group_add` if needed.
3. **Storage:** tables `ir_remotes(id, name)` and `ir_buttons(id, remote_id, label, carrier_hz, timings jsonb)`.
   Timings are raw alternating pulse/space microseconds. The repo has `synchronize: false` and
   no migrations, so the module creates its tables with `CREATE TABLE IF NOT EXISTS` on init.
4. **Backend `ir` module** (JWT-protected like other modules):
   - `POST /ir/learn` start capture (`ir-ctl -r -d <rx> --one-shot`), returns the timings; a second press can be requested to confirm stability.
   - `GET/POST/DELETE /ir/remotes`, `POST /ir/remotes/:id/buttons`, `DELETE /ir/buttons/:id`.
   - `POST /ir/buttons/:id/send` (`ir-ctl -d <tx> --carrier=<hz> --send=<file>`), optional `repeat` count/hold.
   - Only one device operation at a time (simple mutex); receive and send are on separate devices.
5. **Plugins/UI:** two entries on the Plugins page, **IR Learn** and **IR Remote**, each opening a dedicated
   panel (existing plugin cards only support fixed action buttons). Learn: choose/create remote, name button, press Learn, confirm. Remote: tab per remote, button grid, click to send, hold to repeat.

## Left to the builder

Exact lirc device numbering, UI styling to match existing plugin components, error states
(no signal, device missing), tests following existing spec patterns.
