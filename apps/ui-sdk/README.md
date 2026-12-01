# UI SDK

把 @ui-sdk/core 0.1.0-beta.19 的弹出层、选择、键入定位、焦点回收和拖动排序拆开，开关后看每个槽位的 ARIA 与焦点。需求板用示例数据，按脚本请求组装对应控件，并显示生成的 primitive。

上游是 [vercel-labs/ui](https://github.com/vercel-labs/ui)（Apache-2.0，`@ui-sdk/react` 与 `@ui-sdk/core` 钉在 `0.1.0-beta.19`）。声明见 `THIRD_PARTY_LICENSE.txt`。

运行：`bun install && bun run dev`，打开 http://localhost:5173/ui-sdk/。2026-12-01 升到 `0.1.0-beta.19`（2026-11-27 发布，满足 3 天门槛，已去掉 bunfig 例外）。新增「命令面板」区块（示例数据）：inline Dialog、Select 的 virtualFocus 做分组，Combobox 的 `highlight()` 在切换分组或打开时定位到第一项。
