# libraries-dev

Jakub Antalik's Libraries.dev in the browser: seven React effect libraries for AI interfaces (border-beam, thinking-orbs, bot-avatars, liquid-gooey, voice-glow, metal-fx, img-fx). A 调参台 shows one effect at a time on a large stage with a deck for its props, Copy props / Copy link and shareable URL state; an Agent 控制台 (示例数据) combines all seven on an assistant surface with a 原版 / 特效 comparison.

## Sub-features

- `top` h1 "Libraries.dev"; tablist "视图" with tabs 调参台 / Agent 控制台; button "切换主题"
- `deck` tablist "效果" with tabs Border beam / Thinking orb / Bot avatar / Liquid gooey / Voice glow / Metal / Image (horizontally scrollable at 390px); tabpanel with the live effect; aside "Deck" with selects, sliders (outputs tabular), switches, buttons Copy props, Copy link, Reset (disabled at defaults)
- `agent` 示例数据 pill; radiogroup 模式 (特效/原版); region 助手 with four bot buttons (aria-pressed); radiogroup 面板 (对话/封面); transcript; action pills 总结要点 / 翻译成英文 / 生成封面; composer textbox 消息, buttons 模拟语音 (aria-pressed) and 发送
- `hash` tab + fx + non-default params
- reduced motion: animations paused (border-beam via html.fx-paused), simulated voice level static; hidden tab: html.page-hidden pauses animations

## How to get to it (user POV)

- Open `https://li.yishan.app/libraries-dev/`, locally `http://127.0.0.1:<port>/libraries-dev/` from `dist/`.
- Pick an effect and move its controls; open Agent 控制台, send a message or press 生成封面.

## Driving it with scripts/verify.ts

Preconditions:

- `bash scripts/build-all.sh libraries-dev` succeeded and `dist/libraries-dev/index.html` exists.
- Doctor steps pass (HTTP 200, `#xbm-home-link`, no console errors).

- **Main interaction.** `bun scripts/verify.ts libraries-dev` opens the Agent 控制台 tab and picks 模式 原版; the avatars, beam, metal pills and voice glow are replaced by plain controls.
- **Proof.** `.verify/<run>/libraries-dev/before.png`, `after.png`, `after.aria.yml`, `drive.webm`, `STATUS.md`.
- **Other sub-features.** Drive by hand: in the Agent 控制台 pick 面板 封面 and watch the img-fx reveal; on the 调参台 pick Image, press Reveal, change Strength, Copy props. Note: img-fx renders on the CPU (llvmpipe) in headless Chromium, so the cover view can stall the main thread there; the drive avoids it.
