# Answer me with HTML

用上游 `am` CLI（QingYunA/answer-me-with-html v0.6.4，MIT）把 9 份短 Markdown 草稿渲染成离线单页 HTML：xbm demo 流程时序图（挑选、审批、构建、开 PR）、Vercel vs Cloudflare Worker 对比表、画廊时间线、上游 TCP 示例、ASD-STE100 页面，以及 v0.5 新功能的两页示例数据：er 需求变更数据模型（改前/变更/改后切换）和「标注」Remark 发回 Agent；「周报数字」页（示例数据）用 chart 代码块画柱状图、折线图、环形图，可切换 comic / manga / pop catalog 主题，页面工具栏 A− / A+ 调字号；v0.6.4 更新加了「一个 PR 从提交到合并」页（示例数据）：state 状态图 + steps 逐步讲解，渲染后的页面工具栏带 Export 菜单（复制图片 / PNG / PDF）。带主题切换和“草稿 vs 页面”对照。

- Live: https://li.yishan.app/answer-me-with-html/
- Upstream: https://github.com/QingYunA/answer-me-with-html — MIT License, Copyright (c) 2026 Answer me with HTML contributors. Full notice in `LICENSE-answer-me-with-html`. Thanks to QingYunA.

## How it works

- `drafts/*.md` — the Markdown drafts (01–03, 05 drafted with DeepSeek via aider and hand-fixed; 04 is upstream `examples/tcp.en.md` unchanged).
- `scripts/render-pages.sh` runs the upstream CLI (`node <clone>/bin/am.js render`, Node ≥ 20) once per draft and writes `public/pages/<id>.html`; drafts are copied to `public/drafts/`. The generated HTML is committed, so `bun run build` and the root build do not need the CLI.
- Each rendered page carries all three themes (blueprint, shadcn = card, paper = long-read) in light and dark. The gallery switches them by setting `data-theme` / `data-mode` on the same-origin iframe's root element.
- `05-ste100-nightly` renders with `style: strict`: the CLI refuses to write the page if the STE check warns (the first draft failed on two passive sentences and was fixed).

```bash
bun install && bun run dev          # http://localhost:5173/answer-me-with-html/
git clone https://github.com/QingYunA/answer-me-with-html /tmp/amwh && (cd /tmp/amwh && git checkout v0.6.4 && npm ci)
AM_SRC=/tmp/amwh bun run render     # re-render public/pages/
```

## Data sources

Numbers come only from xbm `AGENTS.md`, `git log --merges --first-parent origin/main` (head ce5fd1d), and the upstream README (benchmark: 5,341 → 870 output tokens, 33 s → 12 s, $0.092 → $0.067, Claude Sonnet 5.5, 3 topics × 3 runs, medians). Pages 06, 07, 08 and 09 use labelled example data (示例数据: a made-up task app schema, release-note draft, weekly gallery numbers, and a fictional login-page dark-mode PR); the other pages use no example data.

Not included: `am video` (narration needs a system/ElevenLabs voice; skipped), any backend.
