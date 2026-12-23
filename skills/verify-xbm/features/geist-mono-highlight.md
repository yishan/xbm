# geist-mono-highlight

`apps/geist-mono-highlight` — Geist Mono Highlight（COLRv1 语法高亮字体）实验台。示例数据为模拟内容（`示例数据` 徽标），两个屏幕。

## 屏幕一：调参台

- **THEME** 分段控件：0 关闭 / 1 Vercel / 2 Dracula / 3 One Dark / 4 Monokai / 5 Tokyo Night / 6 Mono，写入 `font-variation-settings: "THME"`.
- **TINT** 分段控件：default / amber / jade / vermilion，非 default 时切换 `font-palette`（blend 开时走 `--gmh-blend-*`）。
- **DPTH** 滑块（0–100，tabular-nums 读数）：写入 `font-variation-settings: "DPTH"`.
- **混合** 开关：在 `Geist Mono Highlight` 与 `Geist Mono Highlight Blend`（COLRv1 blend）间切换字体族。
- **预设** 分段：TypeScript / C 配置 / SQL / Markdown / 跨行块注释边界，均为 ≤ 60 字符/行的示例数据。
- **主题卡片样张**：`SPECIMEN_SNIPPET`（≤ 36 字符/行）在 light/dark 下并排校对。
- **CSS 片段**：按当前状态生成 @font-face + `pre, code` 规则，带复制按钮（1.5s 勾选反馈）。
- **能力探测**：`detectColrv1Support()`（`font-tech(color-COLRv1)`），不支持时隐藏 blend 相关选项。
- 状态经 hash 编解码（`encodeStateToHash` / `decodeStateFromHash`：theme、tint、depth、blend、preset）。

## 屏幕二：零 JS 实测

- 不依赖 JS 运行时，用 `role="radio"` 列表切换两组压力用例：
  - **块注释 / 单行注释**：`/* … */` 跨行 vs `//` 单行，检查关键字颜色是否被吞。
  - **散文 / 代码**：普通行文里的 `return` / `const` / `true` vs 真实代码节点。
- 渲染区给出 `语法 <span> 节点` 计数，用于确认着色来自构建期生成的语法节点而非运行时脚本。
- 切换 radio 即重绘；移动端控件触控目标 ≥ 44px，textarea 字号 ≥ 16px 防 iOS 缩放。

## 驱动（`DRIVES["geist-mono-highlight"]`）

- 步骤 1：点 `role="radio"` 中的 `零 JS 实测`，进入实测屏；
- 步骤 2：点 `role="radio"` 中的 `// 单行注释`，切到单行注释变体；
- 期望文本：`语法 <span> 节点` 出现（计数已渲染）。

证据：`drive.webm`、`before.png` / `after.png`、`screenshot.png` / `screenshot-dark.png`（light/dark 跟随 `prefers-color-scheme`，`.dark` 落在 `<html>`，localStorage key `gmh-theme`）。
