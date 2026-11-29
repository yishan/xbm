# Session plan (DeepSeek via run.sh; each session reads CONVENTIONS.md + GUIDANCE.md)
- s01 msg-01.md: src/lab/guidance.ts, src/lab/state.ts (data + URL hash).
- s02 msg-02.md: src/lab/controls.tsx (Slider with label/output, Segmented Mechanical|Principled toggle, ReplayButton), src/lab/stages.tsx (12 stage components keyed by PrincipleId; each animates its subject once per replay token via useAnimate; mechanical = linear, no principle).
- s03 msg-03.md: src/lab/dashboard.tsx + src/lab/sample-data.ts (screen 2 「数据大屏动效」: 4 KPI cards, bar chart, line chart, 6-node architecture graph; mixer sliders anticipation / overlap stagger / slow-in-out curve / exaggeration; "Update data" button; 示例数据 once).
- s04 msg-04.md: src/App.tsx (header h1, screen switch Lab | Dashboard, speed 0.25/0.5/1, theme toggle, Replay all, Copy link, Reset; card grid 1 col @390, 2 @768, 3 @1280; hash sync; footer attribution MIT).
Then hand glue, build-all, verify, Playwright 1280/390 light/dark/reduced, emil review passes, DeepSeek fix session(s).
