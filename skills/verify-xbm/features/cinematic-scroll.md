# cinematic-scroll

`apps/cinematic-scroll` — 基于 MotionSites（@viktoroddy）Energy Fibres 的滚动叙事演示。纯 WebGL2 光纤依次变为扇形、光墙、光刷、光束、沙漏、光管和径向光圈，最后升起清洁能源网格看板（全部为 示例数据）。无 WebGL2 时降级为 Canvas 2D；`?renderer=2d` 可强制使用降级渲染。

## 控件

- 底部时间轴 `时间轴`；章节按钮 扇形 / 光墙 / 沙漏 / 光管 / 看板；播放 / 暂停 / 倒放。
- 右上角 `调参`：光纤密度、辉光、曝光、滚动阻尼，配色 暖金 / 钴蓝 / 翡翠 / 银白，分享链接、复制配置、重置。
- 主题按钮 `切换到浅色` / `切换到深色`，首次加载跟随系统。
- 方向键切换章节，空格播放或暂停。`prefers-reduced-motion: reduce` 下为静态分镜。
- `#stage` 的 `data-renderer`、`data-chapter`、`data-playing`、`data-reduced` 表示当前状态。

## 驱动（`DRIVES["cinematic-scroll"]`）

1. 点击 `看板`；
2. 点击 `调参`；
3. 点击 `钴蓝`；
4. 期望出现 `示例数据`。
