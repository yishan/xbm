# Session plan (DeepSeek via run.sh; each session reads CONVENTIONS.md + GUIDANCE.md)
- s01 msg-01.md: src/shot/engine.ts (pure port of upstream engine maths: easing, prng, camera projector/unproject, focus+light gradients, swap/pulse/glow) + src/shot/params.ts (slider defs, presets, hash state).
- s02 msg-02.md: src/shot/sample-data.ts + src/shot/board.tsx (示例数据 需求收件看板 1440×1000, every visual a pure function of t: rows land, counters swap, batch states change).
- s03 msg-03.md: src/shot/stage.tsx (1920×1080 stage scaled to container: camera rig, subject = board or gallery iframe, DoF backdrop-blur layers, light falloff, vignette, grain canvas, rAF clock, drift tracks with hard cuts, reduced motion).
- s04 msg-04.md: src/shot/controls.tsx + src/App.tsx (header, subject select, preset radios, 7 sliders, play/pause, copy shot, reset, theme, footer credit, hash sync).
Then hand glue, build-all, verify, Playwright 1280/390 light/dark/reduced, emil review passes, DeepSeek fix session(s).
- s02b: board type fixes against engine.swap's numeric return.
- s05: emil-ui-review fixes (preset labels, live region placement, copy failure, drift hidden under reduced motion, aria-labelledby, footer spacing, 批次 titles).
- s06: shot reframing (UI on three frame edges), five batch cards, 44px touch targets for the select and footer link.
- s07 / s07b: Codex fixes — hash overrides relative to the selected preset, Copy shot uses the reduced-motion camera, gallery iframes follow the stage theme (re-applied after the subject's own mount effects).
