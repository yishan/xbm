# PLAN — Answer me with HTML (xbm nightly 2026-10-08, manual start)

**Goal:** show what the `am` CLI from [QingYunA/answer-me-with-html](https://github.com/QingYunA/answer-me-with-html) (MIT, v0.4.14 at first release; v0.5.2 since 2026-10-15; v0.5.10 since 2026-11-01, adding the chart page 08-weekly-numbers rendered once per catalog theme comic / manga / pop; v0.6.4 since 2026-12-01, adding page 09「一个 PR 从提交到合并」with a `state` diagram and `steps` walkthrough, 示例数据; v0.6.6 since 2027-01-01, reader-resizable page width — drag the content edges of a rendered page or use the toolbar Page width menu to resize and reset, enabled by `am config set resize on` in `scripts/render-pages.sh`, plus a steps stacking fix; main@735ae1a (committed 2026-12-09, pinned because no release followed v0.6.4) since 2026-12-15, adding page 10「一个功能从需求到上线」using the upstream `explorer` template with changed-word diff marks, node subtitles and two-way edges) produces, using pages about xbm itself.

## MVP scope
- 10 Markdown drafts in `drafts/`, rendered by the upstream CLI (`am render`) into single-file offline HTML in `public/pages/` (committed; the root build does not need the CLI).
  1. Nightly pipeline (sequence) — AGENTS.md + pick/status notes
  2. Vercel frontend vs Cloudflare Worker backend (table) — AGENTS.md
  3. Gallery timeline — `git log --merges --first-parent origin/main`
  4. Upstream TCP example (reference, copied from `examples/tcp.en.md`)
  5. STE100 mode page (`style: strict`) — upstream `examples/ste100.md` rules
  6. ER requirement change (示例数据) — new `er` component swappable Before / Changes / After
  7. Remark feedback (示例数据) — mark / suggest / keep / doubt / attention blocks and reply note
  8. Weekly numbers chart (示例数据, catalog themes comic / manga / pop) — `chart` code block
  9. PR merge state + steps (示例数据) — `state` diagram and `steps` walkthrough
  10. Feature to launch explorer (示例数据, upstream main) — `explorer` drill-down with changed-word diff marks, node subtitles and two-way edges
- Gallery shell (Vite + React + shadcn/ui minimalist): card per page, theme (blueprint / shadcn / paper) × light/dark switch that loads the pre-rendered variant in an iframe, "draft vs page" side-by-side view, README benchmark quote with link.
- Credit + MIT notice in README and UI.

## Out of scope
- `am video` (needs TTS for the narrated version; skipped), ElevenLabs, any backend / Cloudflare Worker.

## Tasks
1. Scaffold (create-vite react-ts), bunfig, shadcn button, build passes.
2. Drafts (DeepSeek, one per request) → `scripts/render-pages.sh` → 10 pages × 3 themes × 2 modes = 60 HTML files (plus catalog manga/pop variants for 08) + `pages.json` manifest.
3. Shell components (DeepSeek, one per request), hand fixes.
4. Build, root build-all, Playwright QA 1280×800 / 390×844 light+dark, screenshot + video.

## Stack
- Vite + React + TS: repo standard, static.
- Upstream CLI run from a local clone at build/commit time (Node 20); output committed.
