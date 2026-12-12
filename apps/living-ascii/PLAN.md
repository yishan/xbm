# Plan — living-ascii

- s01 — vendored-file edits (licence headers, `uDrift`/`uLean` in `field.js`, `uWeight` + paper mode in `ascii.js`, dispose in `field.js`/`ascii.js`/`post.js`, `allowJs`)
- s02 — `params.ts` (model, ranges, presets, hash state), `samples.ts` (procedural 示例数据 images), `engine.ts` (`LivingEngine`: resize, cover crop, rAF loop that stops when hidden/paused/reduced, PNG snapshot, WebM recordLoop)
- s03 — engine fixes + `controls/index.css` cleanup
- s04 — `playground.tsx` (调参台)
- s05 — `standby.tsx` (展屏待机)
- s06 — `App.tsx`
- s07–s08 — Playwright fixes (samples redesign, glyph = 5×7 CSS px)
- s09 — emil-ui-review fixes
- s10 — emil-ui-polish
- s11 — emil-unslop-design
- s12 — emil-touch-and-accessibility
- s13 — docs/verify/tracking

## Screens

- 调参台 — full-bleed stage, upload/drop/paste, Mode ASCII/Strands, presets Default/Breeze/Gale/Still/Bold, Glyph size, Weight, Density, Wind auto/degrees, Sway, Drift, Lean, Loop, Sun, Copy link, Reset, Save PNG, hash state, keys M and Space
- 展屏待机 — 示例数据 device frame 16:9 / 9:16, 展厅/草地/麦浪/文字, 模式, 循环, 暂停/播放, 录制 WebM of exactly one loop; screen stays dark like hardware
