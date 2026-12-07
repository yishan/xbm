# heatwave

React Bits' Heatwave WebGL background with every one of its 23 props on a control deck, plus a 大屏热度 wall screen where a sample-data 需求收件看板 drives the heat: more incoming requests make the crown hotter and every new batch sends a heat wave.

## Sub-features

- `top` h1 "Heatwave"; tablist "Screens" with tabs 调参台 / 大屏热度; theme button "Switch to light/dark theme"
- `playground` role=img "Heatwave preview"; buttons Pause/Play (hidden under reduced motion), Copy JSX (aria-live "Copied"), Shuffle, Reset (only when changed)
- aside "Props" with sections Look/Motion/Pointer/Canvas: radiogroup Preset, Colors fieldset (1–8 colour inputs "Color N", "Remove color N", "Add color"), Background (colour + None), radiogroup Source, sliders Tilt…Shimmer, Speed, switches Intro/Paused, Mouse interaction, slider Mouse strength, switch Click wave, sliders Grain/Fade/Opacity/Pixel ratio, select Class name
- `intake` section "需求收件看板" with 示例数据 pill, KPIs 今日收件/待分类/每小时, 最近批次 line, list 最新收件, slider 收件速率, buttons 暂停/继续 (hidden under reduced motion), 新批次, 重置
- `hash` view, preset, colors, bg, class, any prop key — only non-defaults
- reduced motion: static frame, no intro/pointer/waves, no auto ticks

## How to get to it (user POV)

- Open `https://li.yishan.app/heatwave/`, locally `http://127.0.0.1:<port>/heatwave/` from `dist/`.
- Pick the "Classic" preset or switch to the 大屏热度 tab.

## Driving it with scripts/verify.ts

Preconditions:

- `bash scripts/build-all.sh heatwave` succeeded and `dist/heatwave/index.html` exists.
- Doctor steps pass (HTTP 200, `#xbm-home-link`, no console errors).

- **Main interaction.** `bun scripts/verify.ts heatwave` clicks tab "大屏热度" then button "新批次"; the live region reads "批次 #N 已生成，M 件" (N depends on how many auto batches already ran).
- **Proof.** `.verify/<run>/heatwave/before.png`, `after.png`, `after.aria.yml`, `drive.webm`, `STATUS.md`.
- **Other sub-features.** Drive by hand with Playwright: preset Glacier sets `#preset=glacier` and Source shows Top; Spacing ArrowRight ×2 shows `1.10` (from `1.00`); clicking the stage sends a wave — not assertable in text.
