# IR buttons from iPhone Shortcuts: Design

**Date:** 2026-12-23
**Status:** Approved (conversation, 2026-12-23)

## Intent and why

The owner recorded nine AC buttons in AutoHub (On, Off, 16°C, 20°C, 26°C, AI On, AI Off,
Cool Flash, Cool Flash Off; remote name "AC Remove") and wants to press them
from an iPhone, including away from home Wi-Fi, without buying an Apple TV or HomePod.

## Goals / non-goals / anti-goals

- Goals: one iPhone Shortcut per recorded button; works from anywhere through the existing
  Cloudflare Tunnel; usable from the Home Screen and Siri; access can be cancelled.
- Non-goals: showing up in the Apple Home app (possible later), on/off status, hold-to-repeat, schedules.
- Anti-goal: a phone key that opens anything in AutoHub other than pressing IR buttons.

## Approaches considered

- A. **Chosen.** Shortcuts call a public AutoHub endpoint protected by a dedicated key.
- B. HomeKit bridge (HAP-NodeJS): appears in Apple Home, but needs a home hub away from home
  and a new service on the Pi's own network.
- C. Reusing the AutoHub login token: expires after 15 minutes and grants full access.

## Design

1. **Key:** one active key. `ir_` + 32 random bytes (base64url). Only its SHA-256 hash is stored.
   Shown once, on creation. Creating a new key replaces the old one; cancelling removes it.
2. **Endpoint:** `POST /api/public/ir/buttons/:id/press`, key in the `X-IR-Key` header (never the
   URL, so it stays out of access logs). Presses once. Replies 200 `{ "message": "AC Up sent" }`.
   Wrong, missing or cancelled key: 401.
3. **Quick taps:** a press waits up to 3 seconds if the IR LED is busy, then replies 409.
4. **UI:** an "iPhone" button in the IR Remote panel opens key status (created, last used),
   Create/Cancel key, a link per button with Copy, and the Shortcuts steps.

## Known limits

- IR is one-way: "sent" means the LED fired, not that the AC responded.
- The recordings are fixed commands (separate On/Off, one per temperature), so repeats are safe.
  There is no relative Up/Down; other temperatures need recording in IR Learn.
- Deleting and re-recording a button gives it a new link.

## Left to the builder

Styling to match the existing IR panel.
