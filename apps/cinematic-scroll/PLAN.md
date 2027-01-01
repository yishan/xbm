# PLAN — Cinematic Scroll

## Goal
Build a Chinese, hand-tunable scroll-driven WebGL2 film of glowing energy fibres, based on MotionSites / @viktoroddy's Energy Fibres, ending in a fictional clean-energy grid dashboard marked 示例数据.

## MVP
- Fixed full-screen #stage and scroll #track. Pure WebGL2 fibres: 扇形 → 光墙 → 光刷 → 光束 → 沙漏 → 穿越光管 → 径向光圈, additive linear-light rendering and dual-level separable 9-tap Gaussian bloom. Scrolling back reverses the sequence.
- Dashboard rises out of the final radial aperture.
- Canvas 2D fallback when WebGL2 is unavailable or context is lost.
- Bottom timeline, five chapter jumps (扇形 / 光墙 / 沙漏 / 光管 / 看板), play / pause / reverse.
- Collapsible top-right panel: fibre density, bloom, exposure, scroll damping, palettes (暖金 / 钴蓝 / 翡翠 / 银白), share URL, copy config, reset.
- Light/dark themes following the system by default; keyboard navigation; 390px layout; reduced-motion static storyboard.
- Out of scope: backend, real telemetry, video or image assets, marketing copy.

## Tasks
1. Scaffold Vite app, write PLAN.md, bunfig.toml, install dependencies, add MIT license.
2. Generate the WebGL2 renderer, bloom pipeline and Canvas 2D fallback with DeepSeek Flash via aider.
3. Generate the UI, dashboard and interaction controller with DeepSeek Flash via aider.
4. Inspect desktop and mobile screenshots in light, dark and reduced motion; run Emil review and polish passes through aider.
5. Add verification recipe, build, capture screenshots and video, open PR.

## Stack
- Vite + React 19 + TypeScript: official scaffold, consistent with the repo.
- Tailwind CSS v4: utility styling with OKLCH tokens.
- Native WebGL2 and Canvas 2D: direct control over instanced ribbons and post-processing without extra dependencies.
- Native accessible buttons and range inputs: minimal controls for a single screen.

## Design decision
Single approved layout: full-stage canvas, compact bottom transport deck, collapsible top-right tuning panel. No taglines, helper text or secondary descriptive labels. Keep bottom-left 140×30px clear for the injected home link.

## Deferred
Additional upstream scenes and live data integrations are outside this single-scene demo.
