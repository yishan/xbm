# Plan — heatwave

- s01: src/heatwave/Heatwave.tsx (vendored upstream, modified: licence header, named export, pulse + heatEase props, dpr resize) + src/heatwave/params.ts (prop model, ranges, presets with light swap, hash state, JSX export, shuffle).
- s02: src/ui/controls.tsx (theme/reduced hooks, Slider, Segmented, Switch, Select, Button, PaletteEditor, BackgroundField) + src/index.css tokens + public/favicon.svg.
- s03: src/screens/playground.tsx (调参台: stage + 23-prop control deck, Copy JSX, Shuffle, Reset).
- s04: src/screens/intake-data.ts + src/screens/intake.tsx (大屏热度: 示例数据 需求收件看板 driving heat; batch → ripple).
- s05: src/App.tsx (header, tabs, hash sync, theme, footer credit).
- s06 (ROOT): README.md, PLAN.md, THIRD_PARTY notice, verify.ts DRIVES entry, features/heatwave.md, tracking entry.
Then build-all, verify, Playwright 1280/390 light/dark/reduced, emil review passes, DeepSeek fix sessions.

## Screens

- 调参台 (stage + 23-prop deck: Look / Motion / Pointer / Canvas, presets Classic/Infrared/Glacier/Rings/Mirage with light-theme palettes, Copy JSX, Shuffle, Reset, hash state)
- 大屏热度 (示例数据 需求收件看板 over the heat; 收件速率 drives heat/haze/speed through heatFor(); batch count is the `pulse` prop, so every batch sends a ripple; reduced motion = no auto ticks, static frame)
