# Sakuga VFX

finktheartist/sakuga-vfx in the browser: ordinary web-component controls that react like key animation — springs squash and overshoot while one canvas throws drawn smoke, impact bursts, debris cubes, contrails and brushed manga SFX words (ドン!, ズバァン!!). A 调参台 puts eight of them on one stage with a deck for intensity, spring, SFX size, on-twos, palette, accent and slow motion (shareable link), and an Agent 面板 wires the composer, agent status, command palette and notification stack to a fake 示例数据 agent run, with a 安静 / 热血 switch to compare them against plain controls.

## Run

    bun install && bun run dev   # http://localhost:5173/sakuga-vfx/

## Credit

The twelve controls in `src/sakuga/vendor/*.js` are vendored unchanged from [sakuga-vfx](https://github.com/finktheartist/sakuga-vfx) by Justin Finkelman (commit 7528b25, MIT, see `THIRD_PARTY_LICENSE` and `src/sakuga/vendor/LICENSE`); the brushed lettering and the toggle's painted frames ship inside those files. The deck drives the core's own `SakugaFX.tune` and clock (slow motion pauses the core and advances it at 0.5× / 0.25×); dark mode only overrides the `--sk-*` colour variables. The core draws no effects under `prefers-reduced-motion`, and the speed control is hidden there. Everything on the Agent 面板 is 示例数据.

