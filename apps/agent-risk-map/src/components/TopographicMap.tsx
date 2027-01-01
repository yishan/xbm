import { useMemo, useRef } from "react";
import type { KeyboardEvent } from "react";
import { RISK_EDGES, TIER_META, TIER_ORDER, ZONES, edgeKey } from "@/data/riskMapData";
import type {
  BlastRadius as BlastTrace,
  ComputedNode,
  MapState as MapComputationResult,
  ReversibilityTier,
  Zone,
  ZoneId,
} from "@/data/riskMapData";

/* ---------------------------------------------------------------- *
 * 几何与配色常量
 * ---------------------------------------------------------------- */

const VIEW = 680;
const CX = 340;
const CY = 340;
const NODE_R = 13;

const TIER_RADIUS: Record<ReversibilityTier, number> = {
  blocked: 44,
  instant: 102,
  backup: 186,
  irreversible: 268,
};

const CONTOUR_TIERS: ReversibilityTier[] = ["instant", "backup", "irreversible"];

const TIER_TONE: Record<ReversibilityTier, string> = {
  blocked: "text-slate-400 dark:text-slate-500",
  instant: "text-teal-600 dark:text-teal-400",
  backup: "text-amber-600 dark:text-amber-400",
  irreversible: "text-red-600 dark:text-red-400",
};

const ZONE_BY_ID = Object.fromEntries(ZONES.map((zone) => [zone.id, zone])) as Record<
  ZoneId,
  Zone
>;

const SECTOR_BOUNDARIES = ZONES.map((zone) => zone.angleDeg + 36);
const SECTOR_LABEL_R = 304;

/** 扇区内节点角度展开：同区节点至少间隔 26°，环降级后标签仍不相撞 */
const MIN_ANGLE_STEP = 26;
const MAX_ZONE_SPAN = 60;

/** 爆炸半径危险轮廓 */
const DANGER_MIN_RADIUS = TIER_RADIUS.blocked;
const DANGER_FALLOFF_START = 12;
const DANGER_FALLOFF_END = 62;
const DANGER_PADDING = 8;
const DANGER_MAX_RADIUS = 318;
const DANGER_SAMPLES = 48;

/** 环高程标签所在的安静径向轴（顶部扇区与右上扇区之间的边界） */
const RING_LABEL_ANGLE = -54;
const RING_LABEL_HEIGHT = 14;

/** 药丸标签避让 */
const PILL_HEIGHT = 15;
const PILL_TOP_OFFSET = 11;
const LABEL_PAD = 2;
const LABEL_NUDGES = [0, -15, 15, -30, 30, -45, 45] as const;

type Anchor = "start" | "middle" | "end";

interface Point {
  x: number;
  y: number;
}

function polar(radius: number, angleDeg: number): Point {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

function textWidth(text: string): number {
  let width = 0;
  for (const char of text) width += char.charCodeAt(0) > 0x2e80 ? 10 : 5.6;
  return width;
}

function nodeLabel(node: ComputedNode): string {
  const zone = ZONE_BY_ID[node.zoneId];
  const prefix = `${zone.label} `;
  return node.label.startsWith(prefix) ? node.label.slice(prefix.length) : node.label;
}

function smoothClosedPath(points: Point[]): string {
  const count = points.length;
  if (count < 3) return "";
  const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = mid(points[count - 1], points[0]);
  let d = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
  for (let i = 0; i < count; i += 1) {
    const current = points[i];
    const next = points[(i + 1) % count];
    const m = mid(current, next);
    d += ` Q ${current.x.toFixed(1)} ${current.y.toFixed(1)} ${m.x.toFixed(1)} ${m.y.toFixed(1)}`;
  }
  return `${d} Z`;
}

interface LabelBox {
  textX: number;
  textY: number;
  anchor: Anchor;
  pillX: number;
  pillW: number;
}

/** 先试外扩位，出界再试内收位，最后兜底夹取，保证药丸标签不出画布 */
function placeLabel(radius: number, angle: number, text: string): LabelBox {
  const width = textWidth(text) + 14;
  const ax = Math.cos((angle * Math.PI) / 180);

  for (const delta of [30, -30]) {
    const labelRadius = radius + delta;
    if (labelRadius < 60) continue;

    const point = polar(labelRadius, angle);
    const outward = delta > 0;
    let anchor: Anchor = "middle";
    if (Math.abs(ax) >= 0.45) {
      const extendsRight = outward ? ax > 0 : ax < 0;
      anchor = extendsRight ? "start" : "end";
    }

    const pillX =
      anchor === "start"
        ? point.x - 7
        : anchor === "end"
          ? point.x + 7 - width
          : point.x - width / 2;

    if (pillX >= 6 && pillX + width <= VIEW - 6) {
      const textX =
        anchor === "start"
          ? pillX + 7
          : anchor === "end"
            ? pillX + width - 7
            : pillX + width / 2;
      return { textX, textY: point.y + 3.5, anchor, pillX, pillW: width };
    }
  }

  const point = polar(radius + 30, angle);
  const pillX = Math.min(Math.max(point.x - width / 2, 6), VIEW - 6 - width);
  return { textX: pillX + width / 2, textY: point.y + 3.5, anchor: "middle", pillX, pillW: width };
}

function angleDistance(a: number, b: number): number {
  const raw = Math.abs(a - b) % 360;
  return raw > 180 ? 360 - raw : raw;
}

/** 同一扇区内的节点按数据顺序展开，保证相邻角度差 >= MIN_ANGLE_STEP */
function spreadNodeAngles(nodes: readonly ComputedNode[]): Record<string, number> {
  const angles: Record<string, number> = {};

  for (const zone of ZONES) {
    const zoneNodes = nodes
      .filter((node) => node.zoneId === zone.id)
      .sort((a, b) => a.angleOffsetDeg - b.angleOffsetDeg || a.id.localeCompare(b.id));

    const count = zoneNodes.length;
    if (count === 0) continue;

    const step = count > 1 ? Math.min(MIN_ANGLE_STEP, MAX_ZONE_SPAN / (count - 1)) : 0;
    zoneNodes.forEach((node, index) => {
      angles[node.id] = zone.angleDeg + (index - (count - 1) / 2) * step;
    });
  }

  return angles;
}

/**
 * 危险轮廓半径：每个可达节点在自己的角度上给足该等级环半径，
 * 向两侧平滑衰减，且永不低于阻断环，因此不会切过中心或漏掉外侧节点。
 */
function dangerRadiusAt(angleDeg: number, items: readonly PlacedNode[]): number {
  let radius = DANGER_MIN_RADIUS;

  for (const item of items) {
    if (!item.node.reachable) continue;

    const target = TIER_RADIUS[item.node.effectiveTier];
    if (target <= DANGER_MIN_RADIUS) continue;

    const diff = angleDistance(angleDeg, item.angle);
    if (diff >= DANGER_FALLOFF_END) continue;

    const t = Math.min(
      1,
      Math.max(0, (diff - DANGER_FALLOFF_START) / (DANGER_FALLOFF_END - DANGER_FALLOFF_START)),
    );
    const eased = 1 - t * t * (3 - 2 * t);
    const candidate = DANGER_MIN_RADIUS + (target - DANGER_MIN_RADIUS) * eased;

    if (candidate > radius) radius = candidate;
  }

  return Math.min(radius + DANGER_PADDING, DANGER_MAX_RADIUS);
}

interface LabelRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function labelRectOf(pillX: number, pillW: number, textY: number): LabelRect {
  return {
    x1: pillX - LABEL_PAD,
    y1: textY - PILL_TOP_OFFSET - LABEL_PAD,
    x2: pillX + pillW + LABEL_PAD,
    y2: textY - PILL_TOP_OFFSET + PILL_HEIGHT + LABEL_PAD,
  };
}

function rectsOverlap(a: LabelRect, b: LabelRect): boolean {
  return a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
}

function curvedEdge(from: Point, to: Point): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const sx = from.x + ux * (NODE_R + 3);
  const sy = from.y + uy * (NODE_R + 3);
  const ex = to.x - ux * (NODE_R + 8);
  const ey = to.y - uy * (NODE_R + 8);
  const mx = (sx + ex) / 2;
  const my = (sy + ey) / 2;
  const cx = mx + (CX - mx) * 0.22;
  const cy = my + (CY - my) * 0.22;
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

/* ---------------------------------------------------------------- *
 * 子图形
 * ---------------------------------------------------------------- */

function TierGlyph({ tier }: { tier: ReversibilityTier }) {
  if (tier === "blocked") {
    return (
      <line x1={-5.5} y1={-5.5} x2={5.5} y2={5.5} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
    );
  }
  if (tier === "instant") {
    return (
      <>
        <path d="M 6 0 A 6 6 0 1 1 2.6 -5.4" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
        <circle r={2.2} fill="currentColor" />
      </>
    );
  }
  if (tier === "backup") {
    return (
      <path d="M 0 -6.6 L 6.6 0 L 0 6.6 L -6.6 0 Z" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
    );
  }
  return (
    <>
      <path d="M 0 -6.8 L 6.6 5.2 L -6.6 5.2 Z" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <line x1={0} y1={-1.4} x2={0} y2={2} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    </>
  );
}

/* ---------------------------------------------------------------- *
 * 图例布局
 * ---------------------------------------------------------------- */

/** 三条等值线环的高程标签，沿扇区边界轴放置，避开所有节点 */
const RING_LABELS = CONTOUR_TIERS.map((tier) => {
  const label = TIER_META[tier].label;
  const width = textWidth(label) + 12;
  const point = polar(TIER_RADIUS[tier], RING_LABEL_ANGLE);
  return {
    tier,
    label,
    width,
    pillX: point.x - width / 2,
    pillY: point.y - RING_LABEL_HEIGHT / 2,
    textX: point.x,
    textY: point.y + 3,
  };
});

const LEGEND_ITEMS = (() => {
  const items = TIER_ORDER.map((tier) => {
    const label = TIER_META[tier].label;
    return { tier, label, width: 18 + textWidth(label) };
  });
  const gap = 18;
  const total =
    items.reduce((sum, item) => sum + item.width, 0) + gap * (items.length - 1);
  let cursor = CX - total / 2;
  return items.map((item) => {
    const positioned = { ...item, x: cursor };
    cursor += item.width + gap;
    return positioned;
  });
})();

/* ---------------------------------------------------------------- *
 * 组件
 * ---------------------------------------------------------------- */

export interface TopographicMapProps {
  mapState: MapComputationResult;
  blastTrace: BlastTrace;
  selectedNodeId: string;
  simulating: boolean;
  onSelectNode: (id: string, startSim?: boolean) => void;
  onStopSimulation: () => void;
}

interface PlacedNode extends LabelBox {
  node: ComputedNode;
  tone: ReversibilityTier;
  dimmed: boolean;
  x: number;
  y: number;
  text: string;
  angle: number;
}

interface EdgePath {
  id: string;
  d: string;
  hot: boolean;
  credential: boolean;
}

export function TopographicMap({
  mapState,
  blastTrace,
  selectedNodeId,
  simulating,
  onSelectNode,
  onStopSimulation,
}: TopographicMapProps) {
  const nodeRefs = useRef<Record<string, SVGGElement | null>>({});

  const placed = useMemo<PlacedNode[]>(() => {
    const angles = spreadNodeAngles(mapState.nodes);

    const items = mapState.nodes.map((node) => {
      const zone = ZONE_BY_ID[node.zoneId];
      const angle = angles[node.id] ?? zone.angleDeg;
      const dimmed = !node.reachable || node.effectiveTier === "blocked";
      const tone = dimmed ? node.baseTier : node.effectiveTier;
      const radius = TIER_RADIUS[tone];
      const point = polar(radius, angle);
      const text = nodeLabel(node);
      const box = placeLabel(radius, angle, text);
      return { node, tone, dimmed, x: point.x, y: point.y, text, angle, ...box };
    });

    // 环高程标签先占位，节点药丸再纵向错开，保证零重叠
    const occupied: LabelRect[] = RING_LABELS.map((ring) => ({
      x1: ring.pillX - LABEL_PAD,
      y1: ring.pillY - LABEL_PAD,
      x2: ring.pillX + ring.width + LABEL_PAD,
      y2: ring.pillY + RING_LABEL_HEIGHT + LABEL_PAD,
    }));

    return items.map((item) => {
      for (const dy of LABEL_NUDGES) {
        const textY = item.textY + dy;
        if (textY - PILL_TOP_OFFSET - LABEL_PAD < 4) continue;
        if (textY - PILL_TOP_OFFSET + PILL_HEIGHT + LABEL_PAD > VIEW - 4) continue;

        const rect = labelRectOf(item.pillX, item.pillW, textY);
        if (occupied.some((other) => rectsOverlap(rect, other))) continue;

        occupied.push(rect);
        return { ...item, textY };
      }

      occupied.push(labelRectOf(item.pillX, item.pillW, item.textY));
      return item;
    });
  }, [mapState]);

  const edges = useMemo<EdgePath[]>(() => {
    const byId: Record<string, PlacedNode> = {};
    for (const item of placed) byId[item.node.id] = item;

    const result: EdgePath[] = [];
    for (const edge of RISK_EDGES) {
      const from = byId[edge.from];
      const to = byId[edge.to];
      if (from === undefined || to === undefined) continue;
      result.push({
        id: `${edge.from}__${edge.to}`,
        d: curvedEdge(from, to),
        hot: blastTrace.pathEdgeKeys.has(edgeKey(edge.from, edge.to)),
        credential: edge.kind === "credential",
      });
    }
    return result;
  }, [placed, blastTrace]);

  const dangerContourPath = useMemo(() => {
    const points: Point[] = [];
    for (let index = 0; index < DANGER_SAMPLES; index += 1) {
      const angleDeg = (360 * index) / DANGER_SAMPLES - 180;
      points.push(polar(dangerRadiusAt(angleDeg, placed), angleDeg));
    }
    return smoothClosedPath(points);
  }, [placed]);

  const selectedPlaced = useMemo(
    () => placed.find((item) => item.node.id === selectedNodeId) ?? null,
    [placed, selectedNodeId],
  );

  const worstTier = useMemo<ReversibilityTier>(() => {
    const { irreversibleCount, backupCount, instantCount } = mapState.summary;
    if (irreversibleCount > 0) return "irreversible";
    if (backupCount > 0) return "backup";
    if (instantCount > 0) return "instant";
    return "blocked";
  }, [mapState]);

  const handleKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    const { key } = event;

    if (key === "ArrowRight" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowUp") {
      event.preventDefault();
      const step = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
      const total = placed.length;
      const next = placed[(index + step + total) % total];
      if (next === undefined) return;
      onSelectNode(next.node.id);
      nodeRefs.current[next.node.id]?.focus();
      return;
    }

    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (simulating) {
        onStopSimulation();
        return;
      }
      const current = placed[index];
      if (current !== undefined) onSelectNode(current.node.id, true);
      return;
    }

    if (key === "Escape") {
      event.preventDefault();
      onStopSimulation();
    }
  };

  return (
    <div className="relative">
      {/* 推演反馈条 */}
      {simulating && selectedPlaced !== null && (
        <div className="pointer-events-none absolute inset-x-0 top-[7%] z-10 flex justify-center px-2">
          <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full border border-slate-900/10 bg-white/95 py-1 pl-3 pr-1 shadow-sm dark:border-white/10 dark:bg-slate-900/95 dark:shadow-none">
            <span
              role="status"
              aria-live="polite"
              className="truncate text-[12px] font-medium text-slate-600 dark:text-slate-300"
            >
              推演中：{selectedPlaced.node.label} · 波及{" "}
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {blastTrace.steps.length}
              </span>{" "}
              节点
            </span>
            <button
              type="button"
              onClick={onStopSimulation}
              className="relative shrink-0 rounded-full bg-slate-900/5 px-2.5 py-1 text-[12px] font-medium text-slate-700 transition-[transform,background-color] duration-150 ease-out after:absolute after:-inset-2 after:content-[''] hover:bg-slate-900/10 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 motion-reduce:transition-none motion-reduce:active:scale-100 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/15 dark:focus-visible:outline-slate-100"
            >
              停止
            </button>
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        role="group"
        aria-label="Agent 风险地形图"
        className="h-auto w-full select-none font-sans"
      >
      <defs>
        <marker id="arm-arrow-dim" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 Z" className="fill-slate-300 dark:fill-slate-700" />
        </marker>
        <marker id="arm-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 0 L 10 5 L 0 10 Z" className="fill-red-600 dark:fill-red-400" />
        </marker>
      </defs>

      {/* 经纬网：扇区划分 + 等值线环 */}
      <g aria-hidden="true">
        {SECTOR_BOUNDARIES.map((angleDeg) => {
          const a = polar(TIER_RADIUS.blocked, angleDeg);
          const b = polar(286, angleDeg);
          return (
            <line
              key={angleDeg}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="currentColor"
              strokeWidth={0.75}
              className="text-slate-300 dark:text-slate-700"
            />
          );
        })}
        <circle
          cx={CX}
          cy={CY}
          r={TIER_RADIUS.blocked}
          fill="none"
          stroke="currentColor"
          strokeWidth={1}
          strokeDasharray="2 6"
          strokeOpacity={0.7}
          className="text-slate-300 dark:text-slate-700"
        />
        {CONTOUR_TIERS.map((tier) => (
          <circle
            key={tier}
            cx={CX}
            cy={CY}
            r={TIER_RADIUS[tier]}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="2 6"
            strokeOpacity={0.55}
            className={TIER_TONE[tier]}
          />
        ))}
      </g>

      {/* 爆炸半径危险多边形 */}
      <g aria-hidden="true" className={TIER_TONE[worstTier]}>
        <path
          d={dangerContourPath}
          fill="currentColor"
          fillOpacity={0.1}
          stroke="currentColor"
          strokeOpacity={0.5}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </g>

      {/* 传播边 */}
      <g aria-hidden="true">
        {edges.map((edge) => (
          <path
            key={edge.id}
            d={edge.d}
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth={edge.hot ? 1.9 : 1}
            strokeOpacity={edge.hot ? 1 : 0.7}
            strokeDasharray={edge.credential ? "4 4" : undefined}
            markerEnd={edge.hot ? "url(#arm-arrow-hot)" : "url(#arm-arrow-dim)"}
            className={edge.hot ? "text-red-600 dark:text-red-400" : "text-slate-300 dark:text-slate-700"}
          />
        ))}
      </g>

      {/* 中心枢纽 */}
      <g aria-label={`可达节点 ${mapState.summary.reachableCount}/${mapState.nodes.length}`}>
        <circle
          cx={CX}
          cy={CY}
          r={34}
          fill="none"
          stroke="currentColor"
          strokeWidth={1}
          className="text-slate-300 dark:text-slate-700"
        />
        <text
          x={CX}
          y={CY + 5}
          textAnchor="middle"
          fontSize={15}
          fontWeight={600}
          className="fill-slate-900 font-mono tabular-nums dark:fill-slate-100"
        >
          {mapState.summary.reachableCount}/{mapState.nodes.length}
        </text>
      </g>

      {/* 风险节点 */}
      {placed.map((item, index) => {
        const selected = item.node.id === selectedNodeId;
        const affected = blastTrace.affectedIds.has(item.node.id);
        const emphasis = selected || affected;
        const tierLabel = TIER_META[item.tone].label;

        return (
          <g
            key={item.node.id}
            id={`arm-node-${item.node.id}`}
            ref={(el) => {
              nodeRefs.current[item.node.id] = el;
            }}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            aria-label={`${item.node.label}，${tierLabel}${item.node.reachable ? "" : "，不可达"}`}
            className={`group cursor-pointer outline-none ${TIER_TONE[item.tone]}`}
            onClick={() => onSelectNode(item.node.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <title>{item.node.label}</title>

            <circle cx={item.x} cy={item.y} r={22} fill="transparent" />

            <circle
              cx={item.x}
              cy={item.y}
              r={NODE_R + 7}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.4}
              className="opacity-0 group-focus-visible:opacity-100"
            />

            {selected && simulating ? (
              <>
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={NODE_R + 4}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.2}
                  className="arm-ripple-ring"
                />
                <circle
                  cx={item.x}
                  cy={item.y}
                  r={NODE_R + 4}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.2}
                  className="arm-ripple-ring"
                  style={{ animationDelay: "0.6s" }}
                />
              </>
            ) : null}

            {selected ? (
              <circle
                cx={item.x}
                cy={item.y}
                r={NODE_R + 4}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
              />
            ) : affected ? (
              <circle
                cx={item.x}
                cy={item.y}
                r={NODE_R + 5}
                fill="none"
                stroke="currentColor"
                strokeWidth={1}
                strokeOpacity={0.6}
              />
            ) : null}

            <g transform={`translate(${item.x} ${item.y})`} opacity={item.dimmed ? 0.45 : 1}>
              <circle
                r={NODE_R}
                fill="currentColor"
                fillOpacity={0.16}
                stroke="currentColor"
                strokeWidth={1.5}
                strokeDasharray={item.dimmed ? "3 3" : undefined}
              />
              <TierGlyph tier={item.tone} />
            </g>

            <rect
              x={item.pillX}
              y={item.textY - PILL_TOP_OFFSET}
              width={item.pillW}
              height={PILL_HEIGHT}
              rx={5}
              stroke="currentColor"
              strokeWidth={0.75}
              strokeOpacity={emphasis ? 0 : 0.28}
              className={emphasis ? "fill-slate-900 dark:fill-slate-100" : "fill-white/90 dark:fill-slate-900/90"}
            />
            <text
              x={item.textX}
              y={item.textY}
              textAnchor={item.anchor}
              fontSize={10}
              fontWeight={500}
              className={emphasis ? "fill-white dark:fill-slate-900" : "fill-slate-600 dark:fill-slate-300"}
            >
              {item.text}
            </text>
          </g>
        );
      })}

      {/* 扇区外围标签 */}
      <g aria-hidden="true">
        {ZONES.map((zone) => {
          const point = polar(SECTOR_LABEL_R, zone.angleDeg);
          const ax = Math.cos((zone.angleDeg * Math.PI) / 180);
          const anchor: Anchor = ax > 0.35 ? "end" : ax < -0.35 ? "start" : "middle";
          return (
            <text
              key={zone.id}
              x={point.x}
              y={point.y}
              textAnchor={anchor}
              fontSize={11}
              fontWeight={500}
              className="fill-slate-500 dark:fill-slate-400"
            >
              {zone.label}
            </text>
          );
        })}
      </g>

      {/* 环高程标签 */}
      <g aria-hidden="true">
        {RING_LABELS.map((ring) => (
          <g key={ring.tier} className={TIER_TONE[ring.tier]}>
            <rect
              x={ring.pillX}
              y={ring.pillY}
              width={ring.width}
              height={RING_LABEL_HEIGHT}
              rx={4}
              stroke="currentColor"
              strokeWidth={0.5}
              strokeOpacity={0.35}
              className="fill-white/85 dark:fill-slate-900/85"
            />
            <text
              x={ring.textX}
              y={ring.textY}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              letterSpacing="0.02em"
              className="fill-slate-500 dark:fill-slate-400"
            >
              {ring.label}
            </text>
          </g>
        ))}
      </g>

      {/* 底部图例 */}
      <g transform="translate(0 646)" aria-hidden="true">
        {LEGEND_ITEMS.map((item) => (
          <g key={item.tier} className={TIER_TONE[item.tier]}>
            <rect
              x={item.x}
              y={-9}
              width={12}
              height={12}
              rx={3.5}
              fill="currentColor"
              fillOpacity={0.16}
              stroke="currentColor"
              strokeWidth={1.2}
            />
            <text x={item.x + 18} y={2} fontSize={10} className="fill-slate-500 dark:fill-slate-400">
              {item.label}
            </text>
          </g>
        ))}
        </g>
      </svg>
    </div>
  );
}
