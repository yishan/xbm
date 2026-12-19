# Libraries.dev — build plan

## What
A demo of Libraries.dev by Jakub Antalik: 7 npm packages — border-beam 1.4.1, thinking-orbs 0.3.2,
bot-avatars 0.2.2, liquid-gooey 0.2.2, voice-glow 0.5.0, metal-fx 2.0.11, img-fx 0.5.1 (+ three) —
all MIT, installed from npm. Stack: Vite + React 19 + TypeScript strict + Tailwind v4.

## Screens
### 调参台
- Switcher across the 7 effects (Border beam, Thinking orb, Bot avatar, Liquid gooey, Voice glow, Metal, Image).
- One full-stage live preview of the selected effect.
- Control deck on the right (below the stage under 768px / at 390px), controls depend on selection:
  speed, colour/palette, glow/strength, shape/variant/state, presets; pointer-light / pointer simulation for Metal and Bot avatar.
- Actions: Copy props (live JSX of the current effect, non-default props only; aria-live "Copied"), Copy link, Reset.
- State (tab, effect, every tuned prop) lives in the URL hash so links are shareable.

### Agent 控制台 (示例数据)
- Assistant surface combining: bot-avatars (assistant + bot list with default/working/sleeping states),
  thinking-orbs while working, border-beam on the active card, voice-glow on the composer driven by a
  simulated level while the mic toggle is on, metal-fx action pills, liquid-gooey mode switch,
  img-fx cover-art reveal on a generated card.
- 原版 / 特效 segmented toggle swaps each effect wrapper for the plain component.
- Sending a message (Enter, ignored during IME composition) runs a fake turn: working -> reply streams in -> done.

## Sessions
- s01 core: tokens if needed, src/lib/state.ts (hash state + effect param model), src/lib/hooks.ts
  (usePageHidden + WebGL probe), src/lib/covers.ts (image list).
- s02 调参台.
- s03 Agent 控制台.
- s04 App shell + README.
- Then: Playwright, emil review/polish/unslop, verify + tracking.

## Deferred
- Microphone access (simulated level only).
- Saving settings outside the URL.

## Risks
- Seven libraries, each with its own theme handling.
- Reduced motion and hidden-tab pausing differ per library.
- img-fx needs a WebGL fallback.
- 390px layout with long segmented option lists.
- StrictMode double-mount of WebGL.
