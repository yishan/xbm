# ui-perspective-shots

A live perspective-shot stage adapted from pritamux/ui-perspective-shots (MIT): the subject (a sample-data 需求收件看板, or another li.yishan.app demo in an iframe) sits on a CSS 3D plane (rotateX/rotateZ under a perspective camera) with backdrop-blur depth of field, a light-falloff gradient, a vignette and a grain canvas. The camera runs the upstream launch-reel language: one angle, constant-speed pans left→right, hard cuts between three targets. The board's rows, counters and batch states are pure functions of time.

## Sub-features

- `top` h1 "UI perspective shots"; theme button "Switch to light/dark theme"
- `stage` role=img "Shot preview" (1920×1080 frame scaled to the column); buttons "Pause"/"Play" (hidden under reduced motion), "Copy shot" (aria-live "Copied"), "Reset" (only when the hash has settings)
- `controls` select "Subject" (需求收件看板, TUFFUI, Monohud, Animation Principles, TanStack Charts, UI SDK, Agent Status); radiogroup "Preset" (Standard / Columns / Ticker); sliders Tilt, Rotation, Focal length, Aperture (f/1.4…f/16), Light falloff, Grain, Drift (hidden under reduced motion)
- `hash` s (subject), v (preset), tilt, rotation, focal, aperture, falloff, grain, drift — only non-default values
- reduced motion: no animation frame loop, locked hold on the first target, static grain, frozen board

## How to get to it (user POV)

- Open `https://li.yishan.app/ui-perspective-shots/`, locally `http://127.0.0.1:<port>/ui-perspective-shots/` from `dist/`.
- Pick the "Columns" preset.

## Driving it with scripts/verify.ts

Preconditions:

- `bash scripts/build-all.sh ui-perspective-shots` succeeded and `dist/ui-perspective-shots/index.html` exists.
- Doctor steps pass (HTTP 200, `#xbm-home-link`, no console errors).

- **Main interaction.** `bun scripts/verify.ts ui-perspective-shots` clicks radio "Columns"; the Tilt readout becomes `59°`.
- **Proof.** `.verify/<run>/ui-perspective-shots/before.png`, `after.png`, `after.aria.yml`, `drive.webm`, `STATUS.md`.
- **Other sub-features.** Drive by hand with Playwright: select "Subject" → TUFFUI sets `#s=tuffui`; slider "Aperture" ArrowRight ×2 shows `f/5.6`.
