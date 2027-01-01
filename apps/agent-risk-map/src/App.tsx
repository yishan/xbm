import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ControlRail } from "@/components/ControlRail";
import { NodeInspector } from "@/components/NodeInspector";
import { PermissionFlowMap } from "@/components/PermissionFlowMap";
import { TopBar } from "@/components/TopBar";
import { TopographicMap } from "@/components/TopographicMap";
import { GUARDRAILS, PRESETS } from "@/data/riskMapData";
import type { GuardrailId } from "@/data/riskMapData";
import { useRiskMapState } from "@/state/useRiskMapState";
import type { UseRiskMapStateReturn } from "@/state/useRiskMapState";

const TEXT_MUTED =
  "text-[var(--text-muted,var(--color-zinc-600))] dark:text-[var(--text-muted,var(--color-zinc-400))]";
const BORDER_HAIRLINE =
  "border-[color:var(--border-hairline,var(--color-zinc-200))] dark:border-[color:var(--border-hairline,var(--color-zinc-700))]";
const ACCENT_TEXT =
  "text-[var(--accent,var(--color-teal-700))] dark:text-[var(--accent,var(--color-teal-300))]";
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent,var(--color-teal-600))] dark:focus-visible:outline-[color:var(--accent,var(--color-teal-400))]";

const FOOTER_LINK = `-ml-1 inline-flex min-h-11 items-center rounded-md px-1 underline decoration-1 underline-offset-2 ${ACCENT_TEXT} ${FOCUS}`;

/** 移动端顺序：地图 → 节点详情 → 控制栏；桌面端恢复左中右三栏 */
const STAGE_CELL = "order-1 flex min-h-[420px] min-w-0 flex-col lg:order-2 lg:min-h-0";
const INSPECTOR_CELL = "order-2 min-w-0 lg:order-3";
const RAIL_CELL = "order-3 min-w-0 lg:order-1";

const WORKSPACE =
  "mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-5";
const WORKSPACE_GRID =
  "flex flex-col gap-4 lg:grid lg:grid-cols-[264px_minmax(0,1fr)_296px] lg:items-start lg:gap-4";

const SOURCE_URL = "https://x.com/ozzyxs1a/status/2138610794182922432";

function buildGuardrailLabels(): Record<GuardrailId, string> {
  const record = {} as Record<GuardrailId, string>;
  for (const guardrail of GUARDRAILS) record[guardrail.id] = guardrail.label;
  return record;
}

const GUARDRAIL_LABELS: Record<GuardrailId, string> = buildGuardrailLabels();

export default function App() {
  const state = useRiskMapState();
  const {
    view,
    capabilities,
    selectedNodeId,
    simulating,
    activePresetId,
    revokedNodeIds,
    mapState,
    selectNode,
    toggleSimulation,
    revokeAllUnused,
    enableMitigationForSelected,
    copyShareUrl,
  } = state;

  const [announcement, setAnnouncement] = useState("");
  const prevPresetRef = useRef(activePresetId);
  const prevSimulatingRef = useRef(simulating);
  const prevRevokedCountRef = useRef(revokedNodeIds.length);

  /* 预设切换 */
  useEffect(() => {
    const previous = prevPresetRef.current;
    prevPresetRef.current = activePresetId;
    if (activePresetId === null || activePresetId === previous) return;

    const preset = PRESETS.find((item) => item.id === activePresetId);
    if (preset === undefined) return;
    setAnnouncement(`已应用预设：${preset.label}`);
  }, [activePresetId]);

  /* 爆炸半径模拟开关 */
  useEffect(() => {
    if (simulating === prevSimulatingRef.current) return;
    prevSimulatingRef.current = simulating;
    setAnnouncement(simulating ? "已开始爆炸半径模拟" : "已停止爆炸半径模拟");
  }, [simulating]);

  /* 闲置高危节点撤销 */
  useEffect(() => {
    const previousCount = prevRevokedCountRef.current;
    prevRevokedCountRef.current = revokedNodeIds.length;
    if (revokedNodeIds.length <= previousCount) return;

    const revoked = revokedNodeIds.length - previousCount;
    setAnnouncement(`已撤销 ${revoked} 个闲置高危节点`);
  }, [revokedNodeIds]);

  /* 护栏缓解 */
  const handleEnableMitigation = useCallback(() => {
    const node = mapState.byId[selectedNodeId];
    if (node !== undefined) {
      setAnnouncement(`已开启「${GUARDRAIL_LABELS[node.recommendedGuardrail]}」防护护栏`);
    }
    enableMitigationForSelected();
  }, [mapState.byId, selectedNodeId, enableMitigationForSelected]);

  /* 停止爆炸半径模拟（仅在模拟进行中时切换） */
  const handleStopSimulation = useCallback(() => {
    if (simulating) toggleSimulation();
  }, [simulating, toggleSimulation]);

  /* 分享链接复制结果播报 */
  const handleCopyShareUrl = useCallback(async (): Promise<boolean> => {
    const copied = await copyShareUrl();
    setAnnouncement(copied ? "分享链接已复制" : "复制失败，请手动复制地址栏链接");
    return copied;
  }, [copyShareUrl]);

  const sharedState = useMemo<UseRiskMapStateReturn>(
    () => ({ ...state, copyShareUrl: handleCopyShareUrl }),
    [state, handleCopyShareUrl],
  );

  const isTopo = view === "topo";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-1)]">
      <TopBar state={sharedState} />

      <main className={WORKSPACE}>
        <div className={WORKSPACE_GRID}>
          <section
            aria-label={isTopo ? "风险地形图" : "权限流向图"}
            className={STAGE_CELL}
          >
            {isTopo ? (
              <TopographicMap
                mapState={mapState}
                blastTrace={state.blastTrace}
                selectedNodeId={selectedNodeId}
                simulating={simulating}
                onSelectNode={selectNode}
                onStopSimulation={handleStopSimulation}
              />
            ) : (
              <PermissionFlowMap
                mapState={mapState}
                autoApprove={capabilities.autoApprove}
                selectedNodeId={selectedNodeId}
                selectNode={selectNode}
                onRevokeAllUnused={revokeAllUnused}
              />
            )}
          </section>

          <div className={INSPECTOR_CELL}>
            <NodeInspector state={sharedState} onEnableMitigation={handleEnableMitigation} />
          </div>

          <div className={RAIL_CELL}>
            <ControlRail state={sharedState} />
          </div>
        </div>
      </main>

      <footer className={`mt-auto border-t ${BORDER_HAIRLINE}`}>
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pb-14 pt-3 text-[11px] sm:px-5">
          <a
            className={FOOTER_LINK}
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            灵感来源 @ozzyxs1a
          </a>
          <span className={TEXT_MUTED}>示例数据</span>
        </div>
      </footer>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
