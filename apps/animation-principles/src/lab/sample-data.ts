export type Kpi = { id: string; label: string; value: number; format: "int" | "pct" | "ms"; delta: number };
export type ArchNode = { id: string; label: string; level: 0 | 1 | 2; col: number; load: number };
export type ArchEdge = { from: string; to: string };
export type Snapshot = {
  tick: number;
  kpis: Kpi[];
  bars: { label: string; value: number }[];
  line: number[];
  nodes: ArchNode[];
  hot: string;
};

export const BAR_MAX = 100;

export const EDGES: ArchEdge[] = [
  { from: "Gateway", to: "Auth" },
  { from: "Gateway", to: "Catalog" },
  { from: "Gateway", to: "Orders" },
  { from: "Orders", to: "Payments" },
  { from: "Catalog", to: "Analytics" },
  { from: "Orders", to: "Analytics" },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const KPI_CONFIG: Array<{
  id: string;
  label: string;
  format: "int" | "pct" | "ms";
  base: number;
  min: number;
  max: number;
  step: number;
}> = [
  { id: "visitors", label: "Visitors", format: "int", base: 12000, min: 10000, max: 15000, step: 1 },
  { id: "orders", label: "Orders", format: "int", base: 900, min: 800, max: 1100, step: 1 },
  { id: "conversion", label: "Conversion", format: "pct", base: 3.4, min: 2.5, max: 4.5, step: 0.1 },
  { id: "p95Latency", label: "p95 latency", format: "ms", base: 200, min: 150, max: 260, step: 1 },
];

function kpiValuesAtTick(tick: number): number[] {
  const values = KPI_CONFIG.map((kpi) => kpi.base);

  if (tick === 0) return values;

  for (let step = 1; step <= tick; step++) {
    for (let i = 0; i < KPI_CONFIG.length; i++) {
      const rng = mulberry32(step * 7919 + 50 + i);
      const factor = 0.03 + rng() * 0.09;
      const sign = rng() > 0.5 ? 1 : -1;
      const current = values[i];
      const next = current * (1 + sign * factor);
      const config = KPI_CONFIG[i];
      const clamped = clamp(next, config.min, config.max);
      values[i] = config.step === 1 ? Math.round(clamped) : Math.round(clamped * 10) / 10;
    }
  }

  return values;
}

function barsAtTick(tick: number): { label: string; value: number }[] {
  const rng = mulberry32(tick * 7919 + 200);
  return DAYS.map((label) => ({
    label,
    value: Math.round(20 + rng() * 75),
  }));
}

function lineAtTick(tick: number): number[] {
  const rng = mulberry32(tick * 7919 + 300);
  const values: number[] = [];
  let previous = 10 + rng() * 80;
  values.push(Math.round(previous * 10) / 10);

  for (let i = 1; i < 24; i++) {
    const step = (rng() - 0.5) * 20;
    const next = clamp(previous + step, 10, 90);
    previous = Math.round(next * 10) / 10;
    values.push(previous);
  }

  return values;
}

function nodesAtTick(tick: number): ArchNode[] {
  const ids = ["Gateway", "Auth", "Catalog", "Orders", "Payments", "Analytics"];
  const levels: (0 | 1 | 2)[] = [0, 1, 1, 1, 2, 2];
  const cols = [1, 0, 1, 2, 0.5, 1.5];
  const rng = mulberry32(tick * 7919 + 400);

  return ids.map((id, index) => ({
    id,
    label: id,
    level: levels[index],
    col: cols[index],
    load: Math.round((0.2 + rng() * 0.8) * 100) / 100,
  }));
}

function hotFromNodes(nodes: ArchNode[], previousNodes?: ArchNode[]): string {
  if (!previousNodes) {
    const nonGateway = nodes.filter((n) => n.id !== "Gateway");
    const rng = mulberry32(0 * 7919 + 500);
    return nonGateway[Math.floor(rng() * nonGateway.length)].id;
  }

  let bestId = nodes[0].id;
  let bestDiff = -1;
  for (let i = 0; i < nodes.length; i++) {
    const current = nodes[i].load;
    const previous = previousNodes.find((p) => p.id === nodes[i].id)?.load ?? current;
    const diff = Math.abs(current - previous);
    if (diff > bestDiff) {
      bestDiff = diff;
      bestId = nodes[i].id;
    }
  }
  return bestId;
}

export function formatKpi(kpi: Kpi): string {
  switch (kpi.format) {
    case "int":
      return Math.round(kpi.value).toLocaleString("en-US");
    case "pct":
      return `${kpi.value.toFixed(1)}%`;
    case "ms":
      return `${Math.round(kpi.value)} ms`;
  }
}

export function snapshot(tick: number): Snapshot {
  const kpiValues = kpiValuesAtTick(tick);
  const previousKpiValues = tick > 0 ? kpiValuesAtTick(tick - 1) : undefined;

  const kpis = KPI_CONFIG.map((config, index) => {
    const value = kpiValues[index];
    const previous = previousKpiValues ? previousKpiValues[index] : value;
    const delta = previous === value ? 0 : ((value - previous) / previous) * 100;
    return {
      id: config.id,
      label: config.label,
      value,
      format: config.format,
      delta: Math.round(delta * 10) / 10,
    };
  });

  const nodes = nodesAtTick(tick);
  const previousNodes = tick > 0 ? nodesAtTick(tick - 1) : undefined;

  return {
    tick,
    kpis,
    bars: barsAtTick(tick),
    line: lineAtTick(tick),
    nodes,
    hot: hotFromNodes(nodes, previousNodes),
  };
}
