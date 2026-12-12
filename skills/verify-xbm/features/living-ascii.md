# living-ascii

yusen-dev/living-ascii in the browser: a still image rebuilt as ~160k swaying three.js shader strands, with every 5×7 cell drawing one of 32 stroke glyphs that turns with the strand beneath it. A 调参台 to drop in your own image and tune density, wind, drift, lean, sun and glyph size/weight, and a 展屏待机 screen that loops sample-data 展厅 / 草地 / 文字 images in 16:9 and 9:16 frames with WebM recording.

## Sub-features

- `top` h1 "Living ASCII"; tablist "Screens" with tabs 调参台 / 展屏待机; theme button "Switch to light/dark theme"
- `playground` role=img "Living ASCII preview"; buttons Pause/Play (hidden under reduced motion), Upload image, Save PNG; aside "Controls" with radiogroups Image / Preset / Mode, sliders Glyph size, Weight, Density, switch Auto wind, sliders Wind, Sway, Drift, Lean, Loop, Sun, buttons Copy link (aria-live "Link copied"), Reset (only when changed)
- `standby` role=img "展屏待机画面"; 示例数据 pill; radiogroups 画幅 / 画面 / 模式; input 文字 (only for 文字); slider 循环; buttons 暂停/播放 and 录制 WebM (hidden under reduced motion or without MediaRecorder)
- `hash` view, sample, and any non-default of mode, density, wind, amp, drift, lean, light, glyph, weight, loop
- reduced motion: one static frame at phase 0.25, no rAF; hidden tab: loop stops; no WebGL2: "此设备不支持 WebGL2"

## How to get to it (user POV)

- Open `https://li.yishan.app/living-ascii/`, locally `http://127.0.0.1:<port>/living-ascii/` from `dist/`.
- Pick a preset or switch to 展屏待机.

## Driving it with scripts/verify.ts

Preconditions:

- `bash scripts/build-all.sh living-ascii` succeeded and `dist/living-ascii/index.html` exists.
- Doctor steps pass (HTTP 200, `#xbm-home-link`, no console errors).

- **Main interaction.** `bun scripts/verify.ts living-ascii` clicks the Preset radio "Gale"; the Sway readout reads "1.80" and the hash gains `amp=1.8`.
- **Proof.** `.verify/<run>/living-ascii/before.png`, `after.png`, `after.aria.yml`, `drive.webm`, `STATUS.md`.
- **Other sub-features.** Drive by hand with Playwright: tab 展屏待机 shows the 示例数据 frame; key M toggles ASCII/Strands when focus is on the page; rendering is GPU-bound and runs ~1 fps under SwiftShader in headless CI, which is expected.
