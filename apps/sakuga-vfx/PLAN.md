# Plan — sakuga-vfx

**What**
- Vendor finktheartist/sakuga-vfx @7528b25 (MIT, © 2026 Justin Finkelman): 31 dependency-free web components whose anime effects are drawn in canvas / shadow DOM.
- We vendor 12 of them verbatim under `src/sakuga/vendor/` (button, toggle, slider, dial, hold-button, star-rating, copy, segmented, agent-status, composer, command, notify-stack) with the upstream LICENSE beside them. Never edited; only tweaked from outside through their open shadow roots.
- Vite + React 19 + TypeScript strict + Tailwind v4. Allowed deps only: react, react-dom, @vercel/analytics, the two fontsource fonts. No icon or animation library.
- Reduced motion: the core already draws no effects when `prefers-reduced-motion: reduce`; our own slow-mo loop stays off and the Speed control is not rendered.

**Screens**
- 调参台 — Workbench: 8 controls (button, toggle, slider, dial, hold-button, star-rating, copy, segmented) in a 2-column grid of named cells, plus a deck with Intensity / Spring / SFX / On twos / Palette / Accent / Speed, hash-persisted state, Copy link and Reset. Chinese tab names, English deck labels (they map to upstream tune names).
- Agent 面板 (示例数据) — one visible 示例数据 pill, then composer + agent status + command palette + notify stack driving a fake agent run. A 安静 / 热血 switch swaps the sakuga controls for plain ones.

**Sessions**
- s01 core: `PLAN.md`, `src/index.css` tokens, `src/sakuga/elements.d.ts`, `src/sakuga/params.ts`, `src/sakuga/fx.ts`.
- s02 调参台 (Workbench screen).
- s03 Agent 面板.
- s04 `src/App.tsx` shell + `README.md`.
- then: Playwright pass, emil review / polish / unslop sessions, verify + tracking.

**Deferred**
- Anything not on the path to the two working screens: extra components from upstream, persisted (non-hash) settings, and a reduced-motion preview toggle.
- The core's `calm` flag is fixed at load and cannot be toggled at runtime, so there is no reduced-motion preview control; the 安静 mode on the Agent screen is the plain-controls comparison instead.

**Risks**
- Each vendored file is ~150KB (each embeds the core), so every screen lazy-loads only its own files via `loadControls`, importing sequentially so the first file installs `window.SakugaFX`.
- Fixed pixel widths inside the components (slider 230px, toggle 108x54 plus an 89px splash margin, agent pill ~176px) must each fit a 390px viewport with no horizontal scroll.
- Bottom-left ~140x30px of the viewport is reserved for the injected "← XG Experiments" pill: footers stay right-aligned, nothing essential lives there.
