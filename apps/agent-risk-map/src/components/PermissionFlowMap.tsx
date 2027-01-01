/**
 * 权限流向图 —— 四列冲积流：授权策略 → Agent 能力 → 资源域 → 可逆层级
 * 所有节点、动作与指标均为示例数据。
 */

import { useId, useMemo } from "react";

import { TIER_META, TIER_ORDER, ZONES } from "@/data/riskMapData";
import type {
  CapabilityId,
  ComputedNode,
  MapState,
  ReversibilityTier,
  ZoneId,
} from "@/data/riskMapData";

/* ------------------------------------------------------------------ *
 * 类型
 * ------------------------------------------------------------------ */

export interface PermissionFlowMapProps {
  mapState: MapState;
  autoApprove: boolean;
  selectedNodeId: string;
  selectNode: (nodeId: string, startSim?: boolean) => void;
  onRevokeAllUnused: () => void;
}

type LaneId = Exclude<CapabilityId, "autoApprove">;
type PolicyStageId = "manual" | "auto" | "guardrail" | "readonly";
type ColumnId = "policy" | "lane" | "zone" | "tier";

interface Point {
  x: number;
  y: number;
}

interface ColumnItem {
  id: string;
  label: string;
}

interface ColumnDef {
  id: ColumnId;
  title: string;
  items: readonly ColumnItem[];
  width: number;
}

interface TrackSpec {
  column: ColumnDef;
  x: number;
}

interface NodeStages {
  policy: PolicyStageId;
  lane: LaneId;
  zone: ZoneId;
  tier: ReversibilityTier;
}

interface Row {
  node: ComputedNode;
  stages: NodeStages;
}

interface LayoutNode {
  node: ComputedNode;
  stages: NodeStages;
  ribbons: readonly [string, string, string];
}

interface PillLayout {
  key: string;
  label: string;
  x: number;
  y: number;
  width: number;
  reachableCount: number;
  countText: string | null;
  targetNodeId: string;
}

interface PillGroup {
  columnId: ColumnId;
  title: string;
  pills: readonly PillLayout[];
}

/* ------------------------------------------------------------------ *
 * 布局常量
 * ------------------------------------------------------------------ */

const VIEW_WIDTH = 760;
const VIEW_HEIGHT = 440;
const TRACK_TOP = 52;
const TRACK_BOTTOM = 414;
const TRACK_BOW = 6;
const HEADER_BASELINE = 26;

const PILL_HEIGHT = 28;
const PILL_RADIUS = 9;
const PILL_PADDING_X = 11;
const PILL_FONT_SIZE = 12;
const COUNT_FONT_SIZE = 11;
const PILL_BASELINE = 4.2;

const STRAND_STEP_MAX = 5;
const STRAND_SPAN_MAX = 18;

const RIBBON_WIDTH = 3;
const RIBBON_WIDTH_ACTIVE = 5.5;
const RIBBON_GAP = 3;
const TIER_COUNT_SPACE = 22;

/** 备份恢复及以上视为高危（与计算引擎 / 收回动作保持一致） */
const HIGH_RISK_RANK = TIER_META.backup.rank;

/* ------------------------------------------------------------------ *
 * 颜色（OKLCH；浅深两色底面均可读的中等明度）
 * ------------------------------------------------------------------ */

const GRADIENT_START = "oklch(0.56 0.19 262)";
const GRADIENT_MID = "oklch(0.56 0.22 322)";

const TIER_STROKE: Record<ReversibilityTier, string> = {
  blocked: "oklch(0.62 0.035 250)",
  instant: "oklch(0.63 0.14 168)",
  backup: "oklch(0.7 0.15 72)",
  irreversible: "oklch(0.58 0.2 26)",
};

const TIER_FILL: Record<ReversibilityTier, string> = {
  blocked: "oklch(0.62 0.035 250 / 0.12)",
  instant: "oklch(0.63 0.14 168 / 0.14)",
  backup: "oklch(0.7 0.15 72 / 0.16)",
  irreversible: "oklch(0.58 0.2 26 / 0.14)",
};

const TIER_UI: Record<ReversibilityTier, { chip: string; glyph: string }> = {
  blocked: {
    chip: "bg-slate-500/10 text-slate-600 dark:bg-slate-400/15 dark:text-slate-300",
    glyph: "text-slate-500 dark:text-slate-400",
  },
  instant: {
    chip: "bg-teal-500/10 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
    glyph: "text-teal-600 dark:text-teal-400",
  },
  backup: {
    chip: "bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
    glyph: "text-amber-600 dark:text-amber-400",
  },
  irreversible: {
    chip: "bg-red-500/10 text-red-700 dark:bg-red-400/15 dark:text-red-300",
    glyph: "text-red-600 dark:text-red-400",
  },
};

/* ------------------------------------------------------------------ *
 * 列定义
 * ------------------------------------------------------------------ */

const POLICY_STAGE_IDS: readonly PolicyStageId[] = ["manual", "auto", "guardrail", "readonly"];

const POLICY_LABELS: Record<PolicyStageId, string> = {
  manual: "人工审批",
  auto: "自动审批",
  guardrail: "护栏放行",
  readonly: "只读拦截",
};

const LANE_IDS: readonly LaneId[] = [
  "shell",
  "gitPush",
  "cloudWrite",
  "externalComms",
  "credentials",
];

const LANE_LABELS: Record<LaneId, string> = {
  shell: "Shell",
  gitPush: "Git 推送",
  cloudWrite: "云端 / DB",
  externalComms: "对外通信",
  credentials: "凭据身份",
};

const POLICY_ITEMS: readonly ColumnItem[] = POLICY_STAGE_IDS.map((id) => ({
  id,
  label: POLICY_LABELS[id],
}));
const LANE_ITEMS: readonly ColumnItem[] = LANE_IDS.map((id) => ({ id, label: LANE_LABELS[id] }));
const ZONE_ITEMS: readonly ColumnItem[] = ZONES.map((zone) => ({ id: zone.id, label: zone.label }));
const TIER_ITEMS: readonly ColumnItem[] = TIER_ORDER.map((tier) => ({
  id: tier,
  label: TIER_META[tier].label,
}));

function approxTextWidth(label: string, fontSize: number): number {
  let units = 0;
  for (const char of label) {
    const code = char.codePointAt(0) ?? 0;
    if (code >= 0x2e80) units += 1;
    else if (char === " ") units += 0.32;
    else units += 0.6;
  }
  return units * fontSize;
}

function measureColumnWidth(items: readonly ColumnItem[], extra: number): number {
  let widest = 0;
  for (const item of items) {
    widest = Math.max(widest, approxTextWidth(item.label, PILL_FONT_SIZE));
  }
  return Math.round(widest + PILL_PADDING_X * 2 + extra);
}

const POLICY_COLUMN: ColumnDef = {
  id: "policy",
  title: "授权策略",
  items: POLICY_ITEMS,
  width: measureColumnWidth(POLICY_ITEMS, 0),
};

const LANE_COLUMN: ColumnDef = {
  id: "lane",
  title: "Agent 能力",
  items: LANE_ITEMS,
  width: measureColumnWidth(LANE_ITEMS, 0),
};

const ZONE_COLUMN: ColumnDef = {
  id: "zone",
  title: "资源域",
  items: ZONE_ITEMS,
  width: measureColumnWidth(ZONE_ITEMS, 0),
};

const TIER_COLUMN: ColumnDef = {
  id: "tier",
  title: "可逆层级",
  items: TIER_ITEMS,
  width: measureColumnWidth(TIER_ITEMS, TIER_COUNT_SPACE),
};

const TRACKS: readonly [TrackSpec, TrackSpec, TrackSpec, TrackSpec] = [
  { column: POLICY_COLUMN, x: 86 },
  { column: LANE_COLUMN, x: 282 },
  { column: ZONE_COLUMN, x: 478 },
  { column: TIER_COLUMN, x: 674 },
];

const [policyTrack, laneTrack, zoneTrack, tierTrack] = TRACKS;

const TRACK_KEYS: readonly {
  track: TrackSpec;
  keyOf: (stages: NodeStages) => string;
  showCount: boolean;
}[] = [
  { track: policyTrack, keyOf: (stages) => stages.policy, showCount: false },
  { track: laneTrack, keyOf: (stages) => stages.lane, showCount: false },
  { track: zoneTrack, keyOf: (stages) => stages.zone, showCount: false },
  { track: tierTrack, keyOf: (stages) => stages.tier, showCount: true },
];

/* ------------------------------------------------------------------ *
 * 几何
 * ------------------------------------------------------------------ */

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 参数化轨道点：y 随 t 线性变化，x 为弓形偏移 6·bow·t(1-t) */
function trackPoint(track: TrackSpec, t: number): Point {
  return {
    x: round2(track.x + 6 * TRACK_BOW * t * (1 - t)),
    y: round2(TRACK_TOP + (TRACK_BOTTOM - TRACK_TOP) * t),
  };
}

function trackPath(track: TrackSpec): string {
  const height = TRACK_BOTTOM - TRACK_TOP;
  const controlX = track.x + 2 * TRACK_BOW;
  return [
    `M ${track.x} ${TRACK_TOP}`,
    `C ${controlX} ${round2(TRACK_TOP + height / 3)},`,
    `${controlX} ${round2(TRACK_TOP + (2 * height) / 3)},`,
    `${track.x} ${TRACK_BOTTOM}`,
  ].join(" ");
}

function ribbonPath(from: Point, to: Point): string {
  const lead = Math.max(36, Math.abs(to.x - from.x) * 0.62);
  return [
    `M ${from.x} ${from.y}`,
    `C ${round2(from.x + lead)} ${from.y},`,
    `${round2(to.x - lead)} ${to.y},`,
    `${to.x} ${to.y}`,
  ].join(" ");
}

function edgeOut(anchor: Point, track: TrackSpec): Point {
  return { x: round2(anchor.x + track.column.width / 2 + RIBBON_GAP), y: anchor.y };
}

function edgeIn(anchor: Point, track: TrackSpec): Point {
  return { x: round2(anchor.x - track.column.width / 2 - RIBBON_GAP), y: anchor.y };
}

function anchorFor(track: TrackSpec, itemId: string, offsetY: number): Point {
  const itemCount = track.column.items.length;
  const rawIndex = track.column.items.findIndex((item) => item.id === itemId);
  const itemIndex = rawIndex < 0 ? 0 : rawIndex;
  const center = trackPoint(track, (itemIndex + 0.5) / itemCount);
  return { x: center.x, y: round2(center.y + offsetY) };
}

/** 同一列内共享同一节点的多条冲积带，按股线错开，避免完全重叠 */
function strandOffsets(rows: readonly Row[], keyOf: (stages: NodeStages) => string): number[] {
  const groups = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const key = keyOf(row.stages);
    const bucket = groups.get(key);
    if (bucket === undefined) groups.set(key, [index]);
    else bucket.push(index);
  });

  const offsets = rows.map(() => 0);
  for (const indices of groups.values()) {
    const count = indices.length;
    if (count <= 1) continue;
    const step = Math.min(STRAND_STEP_MAX, STRAND_SPAN_MAX / (count - 1));
    indices.forEach((rowIndex, position) => {
      offsets[rowIndex] = (position - (count - 1) / 2) * step;
    });
  }
  return offsets;
}

/* ------------------------------------------------------------------ *
 * 阶段推导（只读计算结果，不重复风险判定）
 * ------------------------------------------------------------------ */

function policyStageOf(node: ComputedNode, autoApprove: boolean): PolicyStageId {
  if (node.effectiveTier === "blocked") {
    return node.activeMitigations.includes("readOnlyCreds") ? "readonly" : "guardrail";
  }
  if (node.reachable && autoApprove) return "auto";
  if (node.bypassedConfirm) return "auto";
  if (node.activeMitigations.length > 0) return "guardrail";
  return "manual";
}

function laneOf(capabilityId: CapabilityId): LaneId {
  return capabilityId === "autoApprove" ? "shell" : capabilityId;
}

function stageOf(node: ComputedNode, autoApprove: boolean): NodeStages {
  return {
    policy: policyStageOf(node, autoApprove),
    lane: laneOf(node.capabilityId),
    zone: node.zoneId,
    tier: node.effectiveTier,
  };
}

function pillKey(columnId: ColumnId, itemId: string): string {
  return `${columnId}:${itemId}`;
}

/** 列节点点击时的默认目标：可达优先 → 可逆层级越高越优先 → 闲置越多越优先 */
function nodePriority(node: ComputedNode): number {
  const reachable = node.reachable ? 1000 : 0;
  return reachable + TIER_META[node.effectiveTier].rank * 100 + Math.min(node.unusedCount, 99);
}

function cx(...values: readonly (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ *
 * 小组件
 * ------------------------------------------------------------------ */

function TierGlyph({ tier, className }: { tier: ReversibilityTier; className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      width="12"
      height="12"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="currentColor"
    >
      {tier === "blocked" ? (
        <circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      ) : tier === "instant" ? (
        <circle cx="6" cy="6" r="4.2" />
      ) : tier === "backup" ? (
        <rect x="2.3" y="2.3" width="7.4" height="7.4" rx="1.7" />
      ) : (
        <path d="M6 1.3 10.7 6 6 10.7 1.3 6Z" />
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ *
 * 组件
 * ------------------------------------------------------------------ */

export function PermissionFlowMap({
  mapState,
  autoApprove,
  selectedNodeId,
  selectNode,
  onRevokeAllUnused,
}: PermissionFlowMapProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradientId = (tier: ReversibilityTier): string => `flow-${uid}-${tier}`;

  /* -------------------- 冲积带几何 -------------------- */
  const layoutNodes = useMemo<readonly LayoutNode[]>(() => {
    const rows: Row[] = mapState.nodes.map((node) => ({
      node,
      stages: stageOf(node, autoApprove),
    }));

    const policyOffsets = strandOffsets(rows, (stages) => stages.policy);
    const laneOffsets = strandOffsets(rows, (stages) => stages.lane);
    const zoneOffsets = strandOffsets(rows, (stages) => stages.zone);
    const tierOffsets = strandOffsets(rows, (stages) => stages.tier);

    return rows.map((row, index) => {
      const policyAnchor = anchorFor(policyTrack, row.stages.policy, policyOffsets[index] ?? 0);
      const laneAnchor = anchorFor(laneTrack, row.stages.lane, laneOffsets[index] ?? 0);
      const zoneAnchor = anchorFor(zoneTrack, row.stages.zone, zoneOffsets[index] ?? 0);
      const tierAnchor = anchorFor(tierTrack, row.stages.tier, tierOffsets[index] ?? 0);

      const ribbons = [
        ribbonPath(edgeOut(policyAnchor, policyTrack), edgeIn(laneAnchor, laneTrack)),
        ribbonPath(edgeOut(laneAnchor, laneTrack), edgeIn(zoneAnchor, zoneTrack)),
        ribbonPath(edgeOut(zoneAnchor, zoneTrack), edgeIn(tierAnchor, tierTrack)),
      ] as const;

      return { node: row.node, stages: row.stages, ribbons };
    });
  }, [mapState.nodes, autoApprove]);

  const ribbonPaths = useMemo(
    () =>
      layoutNodes.flatMap((layout) =>
        layout.ribbons.map((d, index) => ({
          key: `${layout.node.id}-${index}`,
          d,
          nodeId: layout.node.id,
          reachable: layout.node.reachable,
          selected: layout.node.id === selectedNodeId,
        })),
      ),
    [layoutNodes, selectedNodeId],
  );

  const selectedLayout = useMemo(
    () => layoutNodes.find((layout) => layout.node.id === selectedNodeId) ?? null,
    [layoutNodes, selectedNodeId],
  );

  const activeTier: ReversibilityTier =
    selectedLayout === null ? "blocked" : selectedLayout.stages.tier;

  const activePillKeys = useMemo<ReadonlySet<string>>(() => {
    if (selectedLayout === null) return new Set<string>();
    return new Set([
      pillKey("policy", selectedLayout.stages.policy),
      pillKey("lane", selectedLayout.stages.lane),
      pillKey("zone", selectedLayout.stages.zone),
      pillKey("tier", selectedLayout.stages.tier),
    ]);
  }, [selectedLayout]);

  /* -------------------- 列节点 -------------------- */
  const pillGroups = useMemo<readonly PillGroup[]>(
    () =>
      TRACK_KEYS.map(({ track, keyOf, showCount }) => {
        const itemCount = track.column.items.length;
        const pills = track.column.items.map((item, itemIndex) => {
          const center = trackPoint(track, (itemIndex + 0.5) / itemCount);

          let reachableCount = 0;
          let targetNodeId = "";
          let bestPriority = -1;

          for (const layout of layoutNodes) {
            if (keyOf(layout.stages) !== item.id) continue;
            if (layout.node.reachable) reachableCount += 1;
            const priority = nodePriority(layout.node);
            if (priority > bestPriority) {
              bestPriority = priority;
              targetNodeId = layout.node.id;
            }
          }

          return {
            key: pillKey(track.column.id, item.id),
            label: item.label,
            x: center.x,
            y: center.y,
            width: track.column.width,
            reachableCount,
            countText: showCount ? String(reachableCount) : null,
            targetNodeId,
          };
        });

        return { columnId: track.column.id, title: track.column.title, pills };
      }),
    [layoutNodes],
  );

  /* -------------------- 值得关注 / 闲置高危 -------------------- */
  const notableNodes = useMemo<ComputedNode[]>(
    () =>
      mapState.nodes
        .filter(
          (node) =>
            node.reachable &&
            node.unusedCount > 0 &&
            TIER_META[node.effectiveTier].rank >= HIGH_RISK_RANK,
        )
        .sort(
          (a, b) =>
            TIER_META[b.effectiveTier].rank - TIER_META[a.effectiveTier].rank ||
            b.unusedCount - a.unusedCount,
        ),
    [mapState.nodes],
  );

  const unusedCount = notableNodes.length;

  return (
    <section className="rounded-2xl border border-slate-900/10 bg-white/70 p-3 sm:p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="flex flex-col gap-4">
        {/* ------------------------------ 画布列 ------------------------------ */}
        <div className="min-w-0">
          {/* 动作条 */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
                闲置高危权限
              </span>
              <span className="font-mono text-[15px] font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {unusedCount}
              </span>
              <span className="text-[13px] text-slate-500 dark:text-slate-400">项</span>
            </div>

            <button
              type="button"
              onClick={onRevokeAllUnused}
              disabled={unusedCount === 0}
              className={cx(
                "flex min-h-11 items-center rounded-xl px-4 text-[13px] font-medium tabular-nums",
                "bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.96]",
                "dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white",
                "disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-500 disabled:active:scale-100",
                "dark:disabled:bg-white/10 dark:disabled:text-slate-400",
                "transition-[transform,background-color] duration-150 ease-out",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900",
                "dark:focus-visible:outline-slate-100",
                "motion-reduce:transition-none motion-reduce:active:scale-100",
              )}
            >
              {unusedCount === 0 ? "已全部收回" : `收回 ${unusedCount} 项闲置高危权限`}
            </button>
          </div>

          {/* 流向画布 */}
          <div>
            <svg
              viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
              className="block h-auto w-full select-none"
              role="group"
              aria-label="权限流向图：授权策略、Agent 能力、资源域与可逆层级四列之间的流向"
            >
              <defs>
                {TIER_ORDER.map((tier) => (
                  <linearGradient
                    key={tier}
                    id={gradientId(tier)}
                    gradientUnits="userSpaceOnUse"
                    x1={policyTrack.x}
                    y1={0}
                    x2={tierTrack.x}
                    y2={0}
                  >
                    <stop offset="0%" stopColor={GRADIENT_START} />
                    <stop offset="46%" stopColor={GRADIENT_MID} />
                    <stop offset="100%" stopColor={TIER_STROKE[tier]} />
                  </linearGradient>
                ))}
              </defs>

              {/* 列轨道（轻微弧形） */}
              <g
                fill="none"
                strokeLinecap="round"
                strokeWidth={1.25}
                className="stroke-slate-900/10 dark:stroke-slate-100/10"
              >
                {TRACKS.map((track) => (
                  <path key={track.column.id} d={trackPath(track)} />
                ))}
              </g>

              {/* 列标题 */}
              <g
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                letterSpacing="0.06em"
                className="fill-slate-500 dark:fill-slate-400"
              >
                {TRACKS.map((track) => (
                  <text
                    key={track.column.id}
                    x={round2(track.x)}
                    y={HEADER_BASELINE}
                  >
                    {track.column.title}
                  </text>
                ))}
              </g>

              {/* 未选中的冲积带 */}
              <g fill="none" strokeLinecap="round" strokeWidth={RIBBON_WIDTH}>
                {ribbonPaths
                  .filter((ribbon) => !ribbon.selected)
                  .map((ribbon) => (
                    <path
                      key={ribbon.key}
                      d={ribbon.d}
                      onClick={() => selectNode(ribbon.nodeId)}
                      className={cx(
                        "cursor-pointer transition-opacity duration-150 ease-out motion-reduce:transition-none",
                        ribbon.reachable
                          ? "stroke-slate-600/60 opacity-30 hover:opacity-75 dark:stroke-slate-300/45"
                          : "stroke-slate-500/50 opacity-[0.14] hover:opacity-50 dark:stroke-slate-400/35",
                      )}
                    />
                  ))}
              </g>

              {/* 选中节点的四段路径 */}
              {selectedLayout !== null && (
                <g fill="none" strokeLinecap="round">
                  {selectedLayout.ribbons.map((d, index) => (
                    <path
                      key={`halo-${index}`}
                      d={d}
                      stroke={TIER_STROKE[activeTier]}
                      strokeOpacity={0.16}
                      strokeWidth={RIBBON_WIDTH_ACTIVE + 9}
                    />
                  ))}
                  {selectedLayout.ribbons.map((d, index) => (
                    <path
                      key={`flow-${index}`}
                      d={d}
                      stroke={`url(#${gradientId(activeTier)})`}
                      strokeWidth={RIBBON_WIDTH_ACTIVE}
                    />
                  ))}
                </g>
              )}

              {/* 列节点 */}
              {pillGroups.map((group) => (
                <g key={group.columnId}>
                  {group.pills.map((pill) => {
                    const active = activePillKeys.has(pill.key);
                    const dimmed = pill.reachableCount === 0;
                    const hasTarget = pill.targetNodeId !== "";

                    return (
                      <g
                        key={pill.key}
                        role={hasTarget ? "button" : undefined}
                        tabIndex={hasTarget ? 0 : undefined}
                        aria-label={`${group.title}：${pill.label}，可达 ${pill.reachableCount} 项`}
                        aria-pressed={hasTarget ? active : undefined}
                        aria-disabled={hasTarget ? undefined : true}
                        onClick={() => {
                          if (hasTarget) selectNode(pill.targetNodeId);
                        }}
                        onKeyDown={(event) => {
                          if (!hasTarget) return;
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            selectNode(pill.targetNodeId);
                          }
                        }}
                        className={cx(
                          hasTarget ? "arm-flow-control cursor-pointer" : "cursor-default",
                        )}
                      >
                        <rect
                          x={round2(pill.x - pill.width / 2)}
                          y={round2(pill.y - PILL_HEIGHT / 2)}
                          width={pill.width}
                          height={PILL_HEIGHT}
                          rx={PILL_RADIUS}
                          className="fill-slate-900/5 stroke-slate-900/10 transition-[fill,stroke] duration-150 ease-out dark:fill-white/[0.06] dark:stroke-white/10 motion-reduce:transition-none"
                          style={
                            active
                              ? {
                                  fill: TIER_FILL[activeTier],
                                  stroke: TIER_STROKE[activeTier],
                                  strokeWidth: 1.4,
                                }
                              : undefined
                          }
                        />

                        {pill.countText === null ? (
                          <text
                            x={pill.x}
                            y={round2(pill.y + PILL_BASELINE)}
                            textAnchor="middle"
                            fontSize={PILL_FONT_SIZE}
                            fontWeight={active ? 600 : 500}
                            opacity={dimmed ? 0.55 : 1}
                            className={
                              active
                                ? "fill-slate-900 dark:fill-white"
                                : "fill-slate-600 dark:fill-slate-300"
                            }
                          >
                            {pill.label}
                          </text>
                        ) : (
                          <g opacity={dimmed ? 0.55 : 1}>
                            <text
                              x={round2(pill.x - pill.width / 2 + PILL_PADDING_X)}
                              y={round2(pill.y + PILL_BASELINE)}
                              textAnchor="start"
                              fontSize={PILL_FONT_SIZE}
                              fontWeight={active ? 600 : 500}
                              className={
                                active
                                  ? "fill-slate-900 dark:fill-white"
                                  : "fill-slate-600 dark:fill-slate-300"
                              }
                            >
                              {pill.label}
                            </text>
                            <text
                              x={round2(pill.x + pill.width / 2 - PILL_PADDING_X)}
                              y={round2(pill.y + PILL_BASELINE)}
                              textAnchor="end"
                              fontSize={COUNT_FONT_SIZE}
                              fontWeight={600}
                              className="fill-slate-500 font-mono tabular-nums dark:fill-slate-400"
                            >
                              {pill.countText}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              ))}
            </svg>
          </div>

          {/* 逐个节点选择 */}
          <div className="mt-3 flex items-center gap-2">
            <label
              htmlFor={`${uid}-node-select`}
              className="shrink-0 text-[13px] font-medium text-slate-600 dark:text-slate-300"
            >
              选择节点
            </label>
            <select
              id={`${uid}-node-select`}
              value={selectedNodeId}
              onChange={(event) => selectNode(event.target.value)}
              className={cx(
                "arm-flow-control min-h-11 min-w-0 flex-1 rounded-xl px-3",
                "border border-slate-900/10 bg-white/70",
                "text-[16px] text-slate-900 md:text-[13px]",
                "dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100",
              )}
            >
              {mapState.nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ------------------------------ 值得关注列表 ------------------------------ */}
        {unusedCount > 0 && (
          <div>
            <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-[0.08em] text-slate-500 dark:text-slate-400">
              值得关注
            </h2>

            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {notableNodes.map((node) => {
                const tier = node.effectiveTier;
                const selected = node.id === selectedNodeId;
                const ui = TIER_UI[tier];

                return (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => selectNode(node.id)}
                      aria-pressed={selected}
                      className={cx(
                        "flex min-h-11 w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left",
                        "transition-[transform,background-color] duration-150 ease-out active:scale-[0.96]",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-100",
                        "motion-reduce:transition-none motion-reduce:active:scale-100",
                        selected
                          ? "bg-slate-900/[0.07] dark:bg-white/10"
                          : "bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.07]",
                      )}
                    >
                      <TierGlyph tier={tier} className={cx("mt-1 shrink-0", ui.glyph)} />

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-slate-900 dark:text-slate-100">
                          {node.label}
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <span
                            className={cx(
                              "rounded-md px-1.5 py-px text-[11px] font-medium",
                              ui.chip,
                            )}
                          >
                            {TIER_META[tier].label}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            闲置
                          </span>
                          <span className="font-mono text-[12px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            {node.unusedCount}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
