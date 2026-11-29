# animation-principles

Disney's 12 animation principles as a playground, with parameters and quotes taken from the dylantarre/animation-principles skills (MIT). Each principle has a stage, its own sliders and a Mechanical / Principled toggle. A second screen, 数据大屏动效, drives a sample-data dashboard's entrance and update motion with the same anticipation, overlap, easing and exaggeration settings.

## Sub-features

- `top` h1 "Animation principles"; tabs "12 principles" / "数据大屏动效"; Speed radiogroup 0.25× / 0.5× / 1×; Replay; Copy link (toast "Link copied"); Reset (only when the hash has settings); Switch to light/dark theme
- `lab` 12 cards (01 Squash & stretch … 12 Appeal): radiogroup "<name> mode" (Mechanical / Principled), button "Replay <name>", a verbatim upstream quote, 2 sliders each (e.g. Amount, Windup, Offset, Delay per level, Curve, Height, Push), card-level Reset when changed
- `dashboard` 「数据大屏动效」 with one 示例数据 pill: 4 KPI cards, 7-day bar chart, line chart, 6-node architecture map; "Update data" advances the deterministic sample snapshot (tick 1 Visitors = 12,861); mixer "Principles" with Anticipation / Follow through & overlap / Slow in & slow out / Exaggeration toggles + sliders (ids dash-*)
- `hash` s=d (dashboard), x (speed), m (comma list of mechanical principles), `<id>.<key>=<value>` for non-default params
- reduced motion: stages show their end pose, dashboard has no entrance and updates swap instantly

## How to get to it (user POV)

- Open `https://li.yishan.app/animation-principles/`, locally `http://127.0.0.1:<port>/animation-principles/` from `dist/`.
- Click the "数据大屏动效" tab, then "Update data".

## Driving it with scripts/verify.ts

Preconditions:

- `bash scripts/build-all.sh animation-principles` succeeded and `dist/animation-principles/index.html` exists.
- Doctor steps pass (HTTP 200, `#xbm-home-link`, no console errors).

- **Main interaction.** `bun scripts/verify.ts animation-principles` clicks tab "数据大屏动效" then button "Update data"; the Visitors KPI reads `12,861`.
- **Proof.** `.verify/<run>/animation-principles/before.png`, `after.png`, `after.aria.yml`, `drive.webm`, `STATUS.md`.
- **Other sub-features.** Drive by hand with Playwright: radiogroup "Squash & stretch mode" → Mechanical sets `#m=squash`; slider "Height" ArrowRight ×2 sets `arc.height=22`.
