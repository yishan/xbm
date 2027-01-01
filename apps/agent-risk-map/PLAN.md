# Agent 风险地图 (apps/agent-risk-map)

## Goal
Build an original, interactive cartographic web demo in Chinese for `li.yishan.app/agent-risk-map/` inspired by [@ozzyxs1a](https://x.com/ozzyxs1a/status/2138610794182922432) ("I designed a map of everything your agents can delete"). All scenarios, assets, and metrics are fictional `示例数据`.

## Core Experience
1. **Top Command Bar**
   - Title **Agent 风险地图** + compact `示例数据` badge
   - Live risk telemetry (`tabular-nums`): `可达节点`, `不可逆节点`, `最长恢复时间`
   - View mode switch: `风险地形图` (topographic radial blast-radius map) / `权限流向图` (curved 4-column alluvial flow inspired by @ozzyxs1a)
   - 4 Presets: `只读助手`, `常规编码`, `运维全权限`, `失控自动化`
   - `分享链接` (URL query state), `重置`, and `浅色 / 深色` theme toggle

2. **Left Control Rail**
   - **Agent 能力授权** (6 switches): `Shell 权限`, `Git 推送`, `云端 / DB 写入`, `对外通信与账单`, `凭据与身份`, `自动审批`
   - **防护护栏** (4 switches): `沙盒隔离`, `高危二次确认`, `只读凭据`, `定时快照` — visibly contract the red irreversible contour zone and downgrade node reversibility in real time
   - **高危动作推演** (5 quick triggers): `rm -rf`, `git push --force`, `DROP TABLE`, `撤销根密钥`, `群发外信`

3. **Center Interactive SVG Map**
   - **风险地形图**: 3 concentric reversibility contours (`秒级撤销` / `备份恢复` / `永久不可逆`) × 5 radial zones (`本地工作区`, `代码与 Git`, `云端与数据库`, `对外通信与账单`, `凭据与身份`) with 15 nodes, curved dependency links, reachable danger contour polygon, and live blast-radius ripple rings around simulated/selected actions. Full keyboard navigation (Arrow keys, Tab, Enter/Space, Escape).
   - **权限流向图**: 4 curved columns (`授权策略` → `Agent 能力` → `资源域` → `可逆层级`) with smooth ribbons, active gradient path highlight, unused high-risk count, and one-click `收回闲置高危权限`.

4. **Right Inspector**
   - Selected node/action detail: name, zone, effective reversibility badge (`已阻断` / `秒级撤销` / `备份恢复` / `永久不可逆`), recovery time, downstream cascade count, ordered propagation path, irreversible losses under current guardrails, plus `模拟推演` and `开启护栏缓解` actions.

## Architecture
- `src/data/riskMapData.ts`: Fictional `示例数据` model — 5 zones, 6 capabilities, 4 guardrails, 4 presets, 15 nodes, dependency edges, and pure risk computation engine (`computeMapState`, `traceBlastRadius`).
- `src/state/useRiskMapState.ts`: URL query sync, preset matching, undo/reset, unused permission cleanup, and theme state (`arm-theme`).
- `src/components/TopBar.tsx`: Compact top header with telemetry, view toggle, presets, share, reset, theme switch.
- `src/components/ControlRail.tsx`: Capability switches, guardrail switches, quick destructive action triggers.
- `src/components/TopographicMap.tsx`: Interactive SVG radial contour map with live blast-radius polygon, ripples, dependency links, and keyboard navigation.
- `src/components/PermissionFlowMap.tsx`: Curved 4-column alluvial permission flow map with active path highlighting and one-click unused revocation.
- `src/components/NodeInspector.tsx`: Propagation path, recovery estimate, irreversible loss list, and quick mitigation controls.
- `src/App.tsx`: Responsive 3-column desktop / stacked 390px mobile layout with bottom-left clearance for `#xbm-home-link` and concise inspiration credit.

## Design & Verification
- Follow `DESIGN.md`: zero taglines, zero helper text, zero explanatory fluff.
- Follow Emil UI skills: OKLCH tokens, `font-synthesis: none`, `tabular-nums`, nested radii, layered light shadows collapsing to 1px white rings in dark mode, `transform`/`opacity`-only motion <= 200ms, `prefers-reduced-motion: reduce`, 44px touch targets on mobile.
- Verify with Playwright at 1280px & 390px (light, dark, reduced-motion), `bash scripts/build-all.sh`, `bun scripts/shoot.ts agent-risk-map`, and `bun scripts/verify.ts --no-shoot agent-risk-map`.
