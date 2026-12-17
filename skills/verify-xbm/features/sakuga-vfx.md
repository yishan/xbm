# sakuga-vfx

finktheartist/sakuga-vfx in the browser: ordinary web-component controls that react like key animation — springs squash and overshoot while one canvas throws drawn smoke, impact bursts, debris cubes, contrails and brushed manga SFX words (ドン!, ズバァン!!). A 调参台 puts eight of them on one stage with a deck for intensity, spring, SFX size, on-twos, palette, accent and slow motion (shareable link), and an Agent 面板 wires the composer, agent status, command palette and notification stack to a fake 示例数据 agent run, with a 安静 / 热血 switch to compare them against plain controls.

## Sub-features

- `top` h1 "Sakuga VFX"; tablist "视图" with tabs 调参台 / Agent 面板; button "切换主题"
- `deck` section "Stage" with 8 named cells (Button, Toggle, Slider, Dial, Hold, Stars, Copy, Segmented) holding <sakuga-*> elements; aside "Deck" with sliders Intensity / Spring / SFX, switch On twos, radiogroups Palette (Paper/Ink), Accent (Pink/Orange/Teal/Violet), Speed (1×/0.5×/0.25×, hidden under reduced motion), buttons Copy link (aria-live "Copied") and Reset (disabled at defaults)
- `agent` 示例数据 pill; radiogroup 模式 (热血/安静); sections 对话 (transcript ol aria-live + composer), Agent 状态, 命令, 通知
- `hash` tab + any non-default of fx, k, sfx, twos, pal, acc, speed
- reduced motion: core draws no effects, no slow-mo loop; hidden tab: SakugaFX.paused

## How to get to it (user POV)

- Open `https://li.yishan.app/sakuga-vfx/`, locally `http://127.0.0.1:<port>/sakuga-vfx/` from `dist/`.
- Press any control, open Agent 面板 and send a message.

## Driving it with scripts/verify.ts

Preconditions:

- `bash scripts/build-all.sh sakuga-vfx` succeeded and `dist/sakuga-vfx/index.html` exists.
- Doctor steps pass (HTTP 200, `#xbm-home-link`, no console errors).

- **Main interaction.** `bun scripts/verify.ts sakuga-vfx` opens the Agent 面板 tab and picks 模式 安静; the plain status pill reads 空闲.
- **Proof.** `.verify/<run>/sakuga-vfx/before.png`, `after.png`, `after.aria.yml`, `drive.webm`, `STATUS.md`.
- **Other sub-features.** Drive by hand: in 热血 mode send a message in the composer and watch thinking -> tool -> streaming -> done, then 回复已完成 lands in 通知.
