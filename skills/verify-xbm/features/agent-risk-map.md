# agent-risk-map

Interactive cartographic **Agent 风险地图** (`li.yishan.app/agent-risk-map/`), inspired by [@ozzyxs1a](https://x.com/ozzyxs1a/status/2138610794182922432). All scenarios and assets are fictional `示例数据`.

## Main interactions
- **风险地形图**: 5 radial zones × 3 reversibility contours (`秒级撤销`, `备份恢复`, `永久不可逆`), live danger contour polygon, dependency cascade paths, and pulsing blast-radius simulation ripples.
- **权限流向图**: Curved 4-column alluvial flow (`授权策略` → `Agent 能力` → `资源域` → `可逆层级`) with active gradient ribbon and one-click `收回闲置高危权限`.
- **Hand-tuning**: 6 capability switches, 4 guardrail switches, 4 presets (`只读助手` / `常规编码` / `运维全权限` / `失控自动化`), 5 quick destructive triggers, URL sharing, keyboard navigation, light/dark theme, and `prefers-reduced-motion`.

## Verify drive
Switch preset to `失控自动化` and open `权限流向图`, confirming `闲置高危权限` renders.
