# PLAN — Geist Mono Highlight

## Goal
Showcase Shu Ding & Vercel's experimental OpenType / COLRv1 variable color font **Geist Mono Highlight**, which compiles a compressed `gpu-lexer` syntax highlighting model directly into Geist Mono — zero JavaScript, zero extra DOM `<span>` nodes, single-line CSS syntax highlighting on any native `<textarea>` or `<code>`.

## Screens
1. **调参台 (Type & Axis Lab)**
   - Full-stage editable native `<textarea>` with multi-language presets (TypeScript, C/固件配置, SQL, Markdown, 块注释边界 — all 示例数据).
   - Instant toggle or split comparison vs plain `Geist Mono`.
   - Hand-tuning control deck:
     - `THME` (0–6 discrete in standard WOFF2, or 0.0–6.0 continuous in Blend COLRv1 WOFF2; 0=关闭, 1=Vercel, 2=Dracula, 3=One Dark, 4=Monokai, 5=Tokyo Night, 6=Mono)
     - `DPTH` (0–100 syntax-role weight depth, plus one-click preset `THME 0 + DPTH 100` monochrome weight-only highlight)
     - `font-palette` (follows light/dark theme + custom `@font-palette-values` tint presets: 默认 / 琥珀暖墨 / 青瓷墨绿 / 朱砂印版)
     - 字号 (13–24px, mobile textarea >= 16px), 行高 (1.35–1.9), Blend 连续混色开关
     - 复制 CSS button (with 1.5s checkmark confirmation) & 分享链接 button (URL hash state) + 重置
   - Clean fallback notice when browser lacks COLRv1 blend support.

2. **零 JS 实测 (Zero-JS Anatomy & Spec Sheet)**
   - Live specimen showing all 6 themes (Vercel, Dracula, One Dark, Monokai, Tokyo Night, Mono) + monochrome depth-only (`THME 0, DPTH 100`) side by side, synced with current code or editable sample.
   - Real-time DOM node counter inspecting the live editable `<textarea>` via DOM API (`textarea.childElementCount === 0`, 1 native `<textarea>`, 0 syntax `<span>`s) updating as the user types.
   - Interactive "近似词法压力测试" card (示例数据) with quick toggles: `/* 跨行块注释 */` vs `// 单行注释`, 散文中的保留字 vs 真实代码, demonstrating OpenType contextual alternates and line-by-line limits.

## Design & Technical Rules
- Strictly follow `DESIGN.md`: no taglines, helper text, or secondary labels.
- OKLCH semantic tokens in `src/index.css` with light/dark variable flip, hairline borders, layered shadows collapsing to white rings in dark mode, `font-synthesis: none`, `tabular-nums`, `prefers-reduced-motion`, keyboard/a11y intact, 390px responsive layout.
- Self-hosted `public/fonts/GeistMonoHighlight.woff2` and `public/fonts/GeistMonoHighlight-Blend.woff2` referenced via `./fonts/...` (base-aware for `/geist-mono-highlight/`).
- Credit Shu Ding & Vercel in footer; keep both SIL OFL 1.1 and MIT texts in `THIRD_PARTY_LICENSE`.
- Bottom-left 140x30px kept clear for injected `#xbm-home-link`.
