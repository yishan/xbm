/**
 * Agent 风险地图 — 状态管理 Hook
 * 管理视图模式、能力开关、护栏开关、节点选中、爆炸半径模拟、主题与 URL 查询参数同步。
 * 全部指标与节点均为示例数据。
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  CAPABILITIES,
  DEFAULT_PRESET_ID,
  GUARDRAILS,
  PRESETS,
  RISK_NODES,
  TIER_META,
  computeMapState,
  traceBlastRadius,
} from "@/data/riskMapData";
import type {
  BlastRadius,
  CapabilityId,
  GuardrailId,
  MapState,
  Preset,
  PresetId,
  RiskNode,
} from "@/data/riskMapData";

/* ------------------------------------------------------------------ *
 * 类型
 * ------------------------------------------------------------------ */

export type ViewMode = "topo" | "flow";
export type ThemeMode = "light" | "dark";

export interface UseRiskMapStateReturn {
  view: ViewMode;
  capabilities: Record<CapabilityId, boolean>;
  guardrails: Record<GuardrailId, boolean>;
  selectedNodeId: string;
  simulating: boolean;
  revokedNodeIds: string[];
  theme: ThemeMode;
  activePresetId: PresetId | null;
  mapState: MapState;
  blastTrace: BlastRadius;
  setView: (view: ViewMode) => void;
  applyPreset: (id: PresetId) => void;
  toggleCapability: (id: CapabilityId) => void;
  toggleGuardrail: (id: GuardrailId) => void;
  selectNode: (nodeId: string, startSim?: boolean) => void;
  toggleSimulation: () => void;
  revokeAllUnused: () => void;
  enableMitigationForSelected: () => void;
  reset: () => void;
  copyShareUrl: () => Promise<boolean>;
  toggleTheme: () => void;
}

/* ------------------------------------------------------------------ *
 * 常量
 * ------------------------------------------------------------------ */

const DEFAULT_VIEW: ViewMode = "topo";
const DEFAULT_SELECTED_NODE_ID = "cloud-drop-table";
const THEME_STORAGE_KEY = "arm-theme";
const THEME_SWITCHING_CLASS = "theme-switching";

/** 备份恢复及以上视为高危（与引擎中 HIGH_RISK_RANK 保持一致） */
const HIGH_RISK_RANK = TIER_META.backup.rank;

const NODE_IDS: ReadonlySet<string> = new Set(RISK_NODES.map((node) => node.id));

const NODE_BY_ID: ReadonlyMap<string, RiskNode> = new Map(
  RISK_NODES.map((node): [string, RiskNode] => [node.id, node]),
);

/* ------------------------------------------------------------------ *
 * 记录构造与预设读取
 * ------------------------------------------------------------------ */

function createCapabilityRecord(): Record<CapabilityId, boolean> {
  const record = {} as Record<CapabilityId, boolean>;
  for (const capability of CAPABILITIES) {
    record[capability.id] = false;
  }
  return record;
}

function createGuardrailRecord(): Record<GuardrailId, boolean> {
  const record = {} as Record<GuardrailId, boolean>;
  for (const guardrail of GUARDRAILS) {
    record[guardrail.id] = false;
  }
  return record;
}

function buildNodesByCapability(): Record<CapabilityId, RiskNode[]> {
  const record = {} as Record<CapabilityId, RiskNode[]>;
  for (const capability of CAPABILITIES) {
    record[capability.id] = RISK_NODES.filter((node) => node.capabilityId === capability.id);
  }
  return record;
}

const NODES_BY_CAPABILITY: Record<CapabilityId, RiskNode[]> = buildNodesByCapability();

function findPreset(id: PresetId): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

function presetCapabilities(id: PresetId): Record<CapabilityId, boolean> {
  const record = createCapabilityRecord();
  const preset = findPreset(id);
  if (preset === undefined) return record;
  for (const capability of CAPABILITIES) {
    record[capability.id] = preset.capabilities[capability.id];
  }
  return record;
}

function presetGuardrails(id: PresetId): Record<GuardrailId, boolean> {
  const record = createGuardrailRecord();
  const preset = findPreset(id);
  if (preset === undefined) return record;
  for (const guardrail of GUARDRAILS) {
    record[guardrail.id] = preset.guardrails[guardrail.id];
  }
  return record;
}

function capabilitiesToMask(capabilities: Record<CapabilityId, boolean>): number {
  let mask = 0;
  let bit = 1;
  for (const capability of CAPABILITIES) {
    if (capabilities[capability.id]) mask |= bit;
    bit <<= 1;
  }
  return mask;
}

function capabilitiesFromMask(mask: number): Record<CapabilityId, boolean> {
  const record = createCapabilityRecord();
  let bit = 1;
  for (const capability of CAPABILITIES) {
    record[capability.id] = (mask & bit) !== 0;
    bit <<= 1;
  }
  return record;
}

function guardrailsToMask(guardrails: Record<GuardrailId, boolean>): number {
  let mask = 0;
  let bit = 1;
  for (const guardrail of GUARDRAILS) {
    if (guardrails[guardrail.id]) mask |= bit;
    bit <<= 1;
  }
  return mask;
}

function guardrailsFromMask(mask: number): Record<GuardrailId, boolean> {
  const record = createGuardrailRecord();
  let bit = 1;
  for (const guardrail of GUARDRAILS) {
    record[guardrail.id] = (mask & bit) !== 0;
    bit <<= 1;
  }
  return record;
}

const DEFAULT_CAPABILITIES: Record<CapabilityId, boolean> = presetCapabilities(DEFAULT_PRESET_ID);
const DEFAULT_GUARDRAILS: Record<GuardrailId, boolean> = presetGuardrails(DEFAULT_PRESET_ID);
const DEFAULT_CAPABILITY_MASK = capabilitiesToMask(DEFAULT_CAPABILITIES);
const DEFAULT_GUARDRAIL_MASK = guardrailsToMask(DEFAULT_GUARDRAILS);

/* ------------------------------------------------------------------ *
 * URL 查询参数 ⇄ 状态
 * ------------------------------------------------------------------ */

interface InitialUrlState {
  view: ViewMode;
  capabilities: Record<CapabilityId, boolean>;
  guardrails: Record<GuardrailId, boolean>;
  selectedNodeId: string;
  revokedNodeIds: string[];
  simulating: boolean;
}

function parseMaskParam(params: URLSearchParams, key: string): number | undefined {
  const raw = params.get(key);
  if (raw === null || !/^\d+$/.test(raw)) return undefined;
  const value = Number.parseInt(raw, 10);
  return Number.isSafeInteger(value) ? value : undefined;
}

/** 解析 r 参数：逗号分隔的节点 ID，去重并校验，非法项直接丢弃 */
function parseRevokedNodesParam(params: URLSearchParams): string[] {
  const raw = params.get("r");
  if (raw === null || raw.length === 0) return [];

  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const nodeId = part.trim();
    if (nodeId.length === 0 || !NODE_IDS.has(nodeId) || seen.has(nodeId)) continue;
    seen.add(nodeId);
    result.push(nodeId);
  }
  return result;
}

function parseUrlState(): InitialUrlState {
  const fallback: InitialUrlState = {
    view: DEFAULT_VIEW,
    capabilities: { ...DEFAULT_CAPABILITIES },
    guardrails: { ...DEFAULT_GUARDRAILS },
    selectedNodeId: DEFAULT_SELECTED_NODE_ID,
    revokedNodeIds: [],
    simulating: false,
  };

  if (typeof window === "undefined") return fallback;

  const params = new URLSearchParams(window.location.search);

  const viewParam = params.get("v");
  const capabilityMask = parseMaskParam(params, "c");
  const guardrailMask = parseMaskParam(params, "g");
  const nodeParam = params.get("n");

  return {
    view: viewParam === "flow" ? "flow" : DEFAULT_VIEW,
    capabilities:
      capabilityMask === undefined ? fallback.capabilities : capabilitiesFromMask(capabilityMask),
    guardrails:
      guardrailMask === undefined ? fallback.guardrails : guardrailsFromMask(guardrailMask),
    selectedNodeId:
      nodeParam !== null && NODE_IDS.has(nodeParam) ? nodeParam : fallback.selectedNodeId,
    revokedNodeIds: parseRevokedNodesParam(params),
    simulating: params.get("sim") === "1",
  };
}

/** 只写出与默认值不同的参数，保持链接紧凑：v / c / g / n / r / sim */
function buildQuery(
  view: ViewMode,
  capabilities: Record<CapabilityId, boolean>,
  guardrails: Record<GuardrailId, boolean>,
  selectedNodeId: string,
  revokedNodeIds: readonly string[],
  simulating: boolean,
): string {
  const params = new URLSearchParams();

  if (view !== DEFAULT_VIEW) params.set("v", view);

  const capabilityMask = capabilitiesToMask(capabilities);
  if (capabilityMask !== DEFAULT_CAPABILITY_MASK) params.set("c", String(capabilityMask));

  const guardrailMask = guardrailsToMask(guardrails);
  if (guardrailMask !== DEFAULT_GUARDRAIL_MASK) params.set("g", String(guardrailMask));

  if (selectedNodeId !== DEFAULT_SELECTED_NODE_ID) params.set("n", selectedNodeId);

  if (revokedNodeIds.length > 0) params.set("r", revokedNodeIds.join(","));

  if (simulating) params.set("sim", "1");

  return params.toString();
}

function buildUrl(query: string): string {
  const { origin, pathname, hash } = window.location;
  return `${origin}${pathname}${query.length > 0 ? `?${query}` : ""}${hash}`;
}

/* ------------------------------------------------------------------ *
 * Hook
 * ------------------------------------------------------------------ */

export function useRiskMapState(): UseRiskMapStateReturn {
  /* -------------------- 初始状态（读取一次 URL） -------------------- */
  const initialUrl = useMemo<InitialUrlState>(() => parseUrlState(), []);

  const [view, setViewState] = useState<ViewMode>(() => initialUrl.view);
  const [capabilities, setCapabilities] = useState<Record<CapabilityId, boolean>>(
    () => initialUrl.capabilities,
  );
  const [guardrails, setGuardrails] = useState<Record<GuardrailId, boolean>>(
    () => initialUrl.guardrails,
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(() => initialUrl.selectedNodeId);
  const [simulating, setSimulating] = useState<boolean>(() => initialUrl.simulating);
  const [revokedNodeIds, setRevokedNodeIds] = useState<string[]>(
    () => initialUrl.revokedNodeIds,
  );
  const [theme, setTheme] = useState<ThemeMode>(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
  );

  /* -------------------- 派生数据 -------------------- */
  const revokedSet = useMemo<ReadonlySet<string>>(
    () => new Set(revokedNodeIds),
    [revokedNodeIds],
  );

  const mapState = useMemo<MapState>(
    () => computeMapState(capabilities, guardrails, revokedSet),
    [capabilities, guardrails, revokedSet],
  );

  const blastTrace = useMemo<BlastRadius>(
    () => traceBlastRadius(selectedNodeId, mapState.byId),
    [selectedNodeId, mapState.byId],
  );

  const activePresetId = useMemo<PresetId | null>(() => {
    const capabilityMask = capabilitiesToMask(capabilities);
    const guardrailMask = guardrailsToMask(guardrails);
    for (const preset of PRESETS) {
      if (
        capabilitiesToMask(preset.capabilities) === capabilityMask &&
        guardrailsToMask(preset.guardrails) === guardrailMask
      ) {
        return preset.id;
      }
    }
    return null;
  }, [capabilities, guardrails]);

  const queryString = useMemo<string>(
    () => buildQuery(view, capabilities, guardrails, selectedNodeId, revokedNodeIds, simulating),
    [view, capabilities, guardrails, selectedNodeId, revokedNodeIds, simulating],
  );

  /* -------------------- URL 同步 -------------------- */
  useEffect(() => {
    if (typeof window === "undefined") return;

    const target = `${window.location.pathname}${queryString.length > 0 ? `?${queryString}` : ""}${window.location.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (target === current) return;

    try {
      window.history.replaceState(null, "", target);
    } catch {
      /* 忽略：部分环境禁用 history API */
    }
  }, [queryString]);

  /* -------------------- 动作 -------------------- */
  const setView = useCallback((next: ViewMode) => {
    setViewState(next);
    // 离开流程视图时停止模拟，避免不可见的动画继续运行
    if (next !== "flow") setSimulating(false);
  }, []);

  const applyPreset = useCallback((id: PresetId) => {
    setCapabilities(presetCapabilities(id));
    setGuardrails(presetGuardrails(id));
    setRevokedNodeIds([]);
  }, []);

  const toggleCapability = useCallback((id: CapabilityId) => {
    setCapabilities((prev) => ({ ...prev, [id]: !prev[id] }));
    // 重新授权时清除该能力下被撤销的节点，使其重新回到地图与半径中
    setRevokedNodeIds((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.filter((nodeId) => {
        const node = NODE_BY_ID.get(nodeId);
        return node !== undefined && node.capabilityId !== id;
      });
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const toggleGuardrail = useCallback((id: GuardrailId) => {
    setGuardrails((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const selectNode = useCallback(
    (nodeId: string, startSim?: boolean) => {
      if (!NODE_IDS.has(nodeId)) return;
      setSelectedNodeId(nodeId);
      if (startSim === true) {
        const node = mapState.byId[nodeId];
        // 仅在节点可达时启动模拟，否则半径为空、动画无意义
        if (node !== undefined && node.reachable) setSimulating(true);
      }
    },
    [mapState.byId],
  );

  const toggleSimulation = useCallback(() => {
    setSimulating((prev) => !prev);
  }, []);

  const revokeAllUnused = useCallback(() => {
    const newlyRevoked = mapState.nodes
      .filter(
        (node) =>
          node.reachable &&
          node.unusedCount > 0 &&
          TIER_META[node.effectiveTier].rank >= HIGH_RISK_RANK,
      )
      .map((node) => node.id);

    if (newlyRevoked.length === 0) return;

    const nextRevoked = new Set(revokedNodeIds);
    for (const nodeId of newlyRevoked) nextRevoked.add(nodeId);
    setRevokedNodeIds(Array.from(nextRevoked));

    // 若某能力下的全部节点都已被撤销，则直接关闭该能力
    setCapabilities((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const capability of CAPABILITIES) {
        if (!prev[capability.id]) continue;
        if (capability.unusedCount <= 0) continue;
        const nodes = NODES_BY_CAPABILITY[capability.id] ?? [];
        if (nodes.length === 0) continue;
        if (nodes.every((node) => nextRevoked.has(node.id))) {
          next[capability.id] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [mapState.nodes, revokedNodeIds]);

  const enableMitigationForSelected = useCallback(() => {
    const node = mapState.byId[selectedNodeId];
    if (node === undefined) return;

    const guardrailId = node.recommendedGuardrail;
    const rule = node.mitigations.find((item) => item.guardrailId === guardrailId);
    const bypassedBy = rule?.bypassedBy;

    setGuardrails((prev) => (prev[guardrailId] ? prev : { ...prev, [guardrailId]: true }));

    // 自动审批会绕过二次确认：开启确认的同时关闭自动审批，否则护栏不生效
    if (bypassedBy !== undefined) {
      setCapabilities((prev) => (prev[bypassedBy] ? { ...prev, [bypassedBy]: false } : prev));
    }

    // 该节点若已被撤销，恢复其可达性，让护栏效果立即可见
    setRevokedNodeIds((prev) =>
      prev.includes(node.id) ? prev.filter((nodeId) => nodeId !== node.id) : prev,
    );
  }, [mapState.byId, selectedNodeId]);

  const reset = useCallback(() => {
    setViewState(DEFAULT_VIEW);
    setCapabilities(presetCapabilities(DEFAULT_PRESET_ID));
    setGuardrails(presetGuardrails(DEFAULT_PRESET_ID));
    setSelectedNodeId(DEFAULT_SELECTED_NODE_ID);
    setSimulating(false);
    setRevokedNodeIds([]);
  }, []);

  const copyShareUrl = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined") return false;

    const url = buildUrl(queryString);

    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      /* 回退到 execCommand */
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "0";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, url.length);
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }, [queryString]);

  const toggleTheme = useCallback(() => {
    if (typeof document === "undefined") return;

    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;

    // 切换期间禁用全部过渡
    root.classList.add(THEME_SWITCHING_CLASS);
    root.classList.toggle("dark", next === "dark");

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* 忽略：隐私模式下 localStorage 不可写 */
    }

    setTheme(next);

    // 等样式生效后再移除，避免过渡动画
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove(THEME_SWITCHING_CLASS);
      });
    });
  }, [theme]);

  return {
    view,
    capabilities,
    guardrails,
    selectedNodeId,
    simulating,
    revokedNodeIds,
    theme,
    activePresetId,
    mapState,
    blastTrace,
    setView,
    applyPreset,
    toggleCapability,
    toggleGuardrail,
    selectNode,
    toggleSimulation,
    revokeAllUnused,
    enableMitigationForSelected,
    reset,
    copyShareUrl,
    toggleTheme,
  };
}
