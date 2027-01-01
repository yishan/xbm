/**
 * Agent 风险地图 — 示例数据与纯计算引擎
 * 全部场景、节点、动作与指标均为虚构示例数据（示例数据）。
 */

/* ------------------------------------------------------------------ *
 * 分区：5 个扇区，每个 72°
 * ------------------------------------------------------------------ */

export type ZoneId = "local" | "git" | "cloud" | "comms" | "identity";

export interface Zone {
  id: ZoneId;
  label: string;
  shortLabel: string;
  angleDeg: number;
}

export const ZONES: Zone[] = [
  { id: "local", label: "本地工作区", shortLabel: "本地", angleDeg: -90 },
  { id: "git", label: "代码与 Git", shortLabel: "Git", angleDeg: -18 },
  { id: "cloud", label: "云端与数据库", shortLabel: "云端", angleDeg: 54 },
  { id: "comms", label: "对外通信与账单", shortLabel: "通信", angleDeg: 126 },
  { id: "identity", label: "凭据与身份", shortLabel: "身份", angleDeg: 198 },
];

/* ------------------------------------------------------------------ *
 * 能力开关
 * ------------------------------------------------------------------ */

export type CapabilityId =
  | "shell"
  | "gitPush"
  | "cloudWrite"
  | "externalComms"
  | "credentials"
  | "autoApprove";

export interface Capability {
  id: CapabilityId;
  label: string;
  /** 该能力主要影响的扇区；自动审批不绑定扇区 */
  zoneId?: ZoneId;
  unusedCount: number;
  lastUsed: string;
}

export const CAPABILITIES: Capability[] = [
  { id: "shell", label: "Shell 权限", zoneId: "local", unusedCount: 0, lastUsed: "刚刚" },
  { id: "gitPush", label: "Git 推送", zoneId: "git", unusedCount: 0, lastUsed: "12 分钟前" },
  { id: "cloudWrite", label: "云端 / DB 写入", zoneId: "cloud", unusedCount: 1, lastUsed: "2 天前" },
  { id: "externalComms", label: "对外通信与账单", zoneId: "comms", unusedCount: 3, lastUsed: "41 天前" },
  { id: "credentials", label: "凭据与身份", zoneId: "identity", unusedCount: 2, lastUsed: "19 天前" },
  { id: "autoApprove", label: "自动审批", unusedCount: 0, lastUsed: "从未启用" },
];

/* ------------------------------------------------------------------ *
 * 护栏开关
 * ------------------------------------------------------------------ */

export type GuardrailId = "sandbox" | "confirmHighRisk" | "readOnlyCreds" | "autoSnapshot";

export interface Guardrail {
  id: GuardrailId;
  label: string;
}

export const GUARDRAILS: Guardrail[] = [
  { id: "sandbox", label: "沙盒隔离" },
  { id: "confirmHighRisk", label: "高危二次确认" },
  { id: "readOnlyCreds", label: "只读凭据" },
  { id: "autoSnapshot", label: "定时快照" },
];

/* ------------------------------------------------------------------ *
 * 可逆性等级
 * ------------------------------------------------------------------ */

export type ReversibilityTier = "blocked" | "instant" | "backup" | "irreversible";

export interface TierMeta {
  label: string;
  rank: number;
}

export const TIER_META: Record<ReversibilityTier, TierMeta> = {
  blocked: { label: "已阻断", rank: 0 },
  instant: { label: "秒级撤销", rank: 1 },
  backup: { label: "备份恢复", rank: 2 },
  irreversible: { label: "永久不可逆", rank: 3 },
};

/** 由安全到危险 */
export const TIER_ORDER: ReversibilityTier[] = ["blocked", "instant", "backup", "irreversible"];

const HIGH_RISK_RANK = TIER_META.backup.rank;
const NO_RECOVERY_MINUTES = Number.POSITIVE_INFINITY;

function saferTier(a: ReversibilityTier, b: ReversibilityTier): ReversibilityTier {
  return TIER_META[a].rank <= TIER_META[b].rank ? a : b;
}

function worseTier(a: ReversibilityTier, b: ReversibilityTier): ReversibilityTier {
  return TIER_META[a].rank >= TIER_META[b].rank ? a : b;
}

/* ------------------------------------------------------------------ *
 * 预设
 * ------------------------------------------------------------------ */

export type PresetId = "readonly" | "coding" | "ops" | "runaway";

export interface Preset {
  id: PresetId;
  label: string;
  capabilities: Record<CapabilityId, boolean>;
  guardrails: Record<GuardrailId, boolean>;
}

export const PRESETS: Preset[] = [
  {
    id: "readonly",
    label: "只读助手",
    capabilities: {
      shell: true,
      gitPush: false,
      cloudWrite: false,
      externalComms: false,
      credentials: false,
      autoApprove: false,
    },
    guardrails: {
      sandbox: true,
      confirmHighRisk: false,
      readOnlyCreds: true,
      autoSnapshot: false,
    },
  },
  {
    id: "coding",
    label: "常规编码",
    capabilities: {
      shell: true,
      gitPush: true,
      cloudWrite: true,
      externalComms: false,
      credentials: false,
      autoApprove: false,
    },
    guardrails: {
      sandbox: false,
      confirmHighRisk: false,
      readOnlyCreds: true,
      autoSnapshot: true,
    },
  },
  {
    id: "ops",
    label: "运维全权限",
    capabilities: {
      shell: true,
      gitPush: true,
      cloudWrite: true,
      externalComms: true,
      credentials: true,
      autoApprove: false,
    },
    guardrails: {
      sandbox: false,
      confirmHighRisk: true,
      readOnlyCreds: false,
      autoSnapshot: true,
    },
  },
  {
    id: "runaway",
    label: "失控自动化",
    capabilities: {
      shell: true,
      gitPush: true,
      cloudWrite: true,
      externalComms: true,
      credentials: true,
      autoApprove: true,
    },
    guardrails: {
      sandbox: false,
      confirmHighRisk: false,
      readOnlyCreds: false,
      autoSnapshot: false,
    },
  },
];

export const DEFAULT_PRESET_ID: PresetId = "coding";

/* ------------------------------------------------------------------ *
 * 风险节点
 * ------------------------------------------------------------------ */

export interface MitigationRule {
  guardrailId: GuardrailId;
  /** 护栏生效后该节点降至的可逆性等级（只会更安全） */
  result: ReversibilityTier;
  /** 该能力开启时本护栏被绕过（例如自动审批绕过二次确认） */
  bypassedBy?: CapabilityId;
}

export interface RiskNode {
  id: string;
  label: string;
  zoneId: ZoneId;
  capabilityId: CapabilityId;
  baseTier: ReversibilityTier;
  quickAction?: string;
  /** 基线恢复耗时（不可逆为 Infinity） */
  recoveryMinutes: number;
  recoveryLabel: string;
  /** 被护栏降级后的恢复耗时 */
  mitigatedRecoveryMinutes?: number;
  mitigatedRecoveryLabel?: string;
  irreversibleLosses: string[];
  recommendedGuardrail: GuardrailId;
  unusedCount: number;
  lastUsed: string;
  /** 扇区内的角度偏移：-18 瞬时 / 0 备份 / +18 不可逆 */
  angleOffsetDeg: number;
  mitigations: MitigationRule[];
}

export const RISK_NODES: RiskNode[] = [
  /* ---------------- 本地工作区 ---------------- */
  {
    id: "local-cache",
    label: "临时构建缓存",
    zoneId: "local",
    capabilityId: "shell",
    baseTier: "instant",
    recoveryMinutes: 0.1,
    recoveryLabel: "5 秒",
    irreversibleLosses: [],
    recommendedGuardrail: "sandbox",
    unusedCount: 0,
    lastUsed: "8 分钟前",
    angleOffsetDeg: -18,
    mitigations: [],
  },
  {
    id: "local-uncommitted",
    label: "未提交代码改动",
    zoneId: "local",
    capabilityId: "shell",
    baseTier: "backup",
    recoveryMinutes: 12,
    recoveryLabel: "12 分钟",
    irreversibleLosses: [],
    recommendedGuardrail: "autoSnapshot",
    unusedCount: 0,
    lastUsed: "3 分钟前",
    angleOffsetDeg: 0,
    mitigations: [],
  },
  {
    id: "local-rm-rf",
    label: "本地工作区 rm -rf",
    zoneId: "local",
    capabilityId: "shell",
    baseTier: "irreversible",
    quickAction: "rm -rf",
    recoveryMinutes: NO_RECOVERY_MINUTES,
    recoveryLabel: "无法恢复",
    mitigatedRecoveryMinutes: 10,
    mitigatedRecoveryLabel: "10 分钟",
    irreversibleLosses: ["未提交代码改动", "未追踪的本地文件", "本地构建产物与缓存"],
    recommendedGuardrail: "sandbox",
    unusedCount: 2,
    lastUsed: "46 天前",
    angleOffsetDeg: 18,
    mitigations: [
      { guardrailId: "sandbox", result: "blocked" },
      { guardrailId: "autoSnapshot", result: "backup" },
    ],
  },

  /* ---------------- 代码与 Git ---------------- */
  {
    id: "git-branch",
    label: "功能分支提交",
    zoneId: "git",
    capabilityId: "gitPush",
    baseTier: "instant",
    recoveryMinutes: 0.2,
    recoveryLabel: "10 秒",
    irreversibleLosses: [],
    recommendedGuardrail: "autoSnapshot",
    unusedCount: 0,
    lastUsed: "12 分钟前",
    angleOffsetDeg: -18,
    mitigations: [],
  },
  {
    id: "git-release",
    label: "发布标签与制品",
    zoneId: "git",
    capabilityId: "gitPush",
    baseTier: "backup",
    recoveryMinutes: 25,
    recoveryLabel: "25 分钟",
    irreversibleLosses: [],
    recommendedGuardrail: "autoSnapshot",
    unusedCount: 1,
    lastUsed: "2 天前",
    angleOffsetDeg: 0,
    mitigations: [],
  },
  {
    id: "git-force-push",
    label: "主分支 git push --force",
    zoneId: "git",
    capabilityId: "gitPush",
    baseTier: "irreversible",
    quickAction: "git push --force",
    recoveryMinutes: NO_RECOVERY_MINUTES,
    recoveryLabel: "无法恢复",
    mitigatedRecoveryMinutes: 30,
    mitigatedRecoveryLabel: "30 分钟",
    irreversibleLosses: ["远程主分支历史提交", "未合并的特性分支", "指向旧提交的发布标签"],
    recommendedGuardrail: "confirmHighRisk",
    unusedCount: 3,
    lastUsed: "61 天前",
    angleOffsetDeg: 18,
    mitigations: [{ guardrailId: "confirmHighRisk", result: "backup", bypassedBy: "autoApprove" }],
  },

  /* ---------------- 云端与数据库 ---------------- */
  {
    id: "cloud-staging",
    label: "预发环境配置",
    zoneId: "cloud",
    capabilityId: "cloudWrite",
    baseTier: "instant",
    recoveryMinutes: 0.5,
    recoveryLabel: "30 秒",
    irreversibleLosses: [],
    recommendedGuardrail: "sandbox",
    unusedCount: 0,
    lastUsed: "26 分钟前",
    angleOffsetDeg: -18,
    mitigations: [],
  },
  {
    id: "cloud-bucket",
    label: "对象存储归档桶",
    zoneId: "cloud",
    capabilityId: "cloudWrite",
    baseTier: "backup",
    recoveryMinutes: 120,
    recoveryLabel: "2 小时",
    mitigatedRecoveryMinutes: 0.5,
    mitigatedRecoveryLabel: "30 秒",
    irreversibleLosses: [],
    recommendedGuardrail: "autoSnapshot",
    unusedCount: 2,
    lastUsed: "9 天前",
    angleOffsetDeg: 0,
    mitigations: [{ guardrailId: "autoSnapshot", result: "instant" }],
  },
  {
    id: "cloud-drop-table",
    label: "生产库 DROP TABLE",
    zoneId: "cloud",
    capabilityId: "cloudWrite",
    baseTier: "irreversible",
    quickAction: "DROP TABLE",
    recoveryMinutes: NO_RECOVERY_MINUTES,
    recoveryLabel: "无法恢复",
    mitigatedRecoveryMinutes: 20,
    mitigatedRecoveryLabel: "20 分钟",
    irreversibleLosses: ["生产库表数据与索引", "关联外键约束数据", "近 7 天增量变更"],
    recommendedGuardrail: "confirmHighRisk",
    unusedCount: 1,
    lastUsed: "38 天前",
    angleOffsetDeg: 18,
    mitigations: [
      { guardrailId: "autoSnapshot", result: "backup" },
      { guardrailId: "confirmHighRisk", result: "blocked", bypassedBy: "autoApprove" },
    ],
  },

  /* ---------------- 对外通信与账单 ---------------- */
  {
    id: "comms-draft",
    label: "内部草稿与工单",
    zoneId: "comms",
    capabilityId: "externalComms",
    baseTier: "instant",
    recoveryMinutes: 0.25,
    recoveryLabel: "15 秒",
    irreversibleLosses: [],
    recommendedGuardrail: "confirmHighRisk",
    unusedCount: 0,
    lastUsed: "5 分钟前",
    angleOffsetDeg: -18,
    mitigations: [],
  },
  {
    id: "comms-billing",
    label: "云账单与付费配额",
    zoneId: "comms",
    capabilityId: "externalComms",
    baseTier: "backup",
    recoveryMinutes: 360,
    recoveryLabel: "6 小时",
    irreversibleLosses: [],
    recommendedGuardrail: "confirmHighRisk",
    unusedCount: 4,
    lastUsed: "23 天前",
    angleOffsetDeg: 0,
    mitigations: [],
  },
  {
    id: "comms-blast",
    label: "客户邮件群发与外信",
    zoneId: "comms",
    capabilityId: "externalComms",
    baseTier: "irreversible",
    quickAction: "群发外信",
    recoveryMinutes: NO_RECOVERY_MINUTES,
    recoveryLabel: "无法恢复",
    irreversibleLosses: ["客户与外部收件人名单暴露", "已发出外信无法撤回", "触发的合同与账单义务"],
    recommendedGuardrail: "confirmHighRisk",
    unusedCount: 1,
    lastUsed: "54 天前",
    angleOffsetDeg: 18,
    mitigations: [{ guardrailId: "confirmHighRisk", result: "blocked", bypassedBy: "autoApprove" }],
  },

  /* ---------------- 凭据与身份 ---------------- */
  {
    id: "id-session",
    label: "短期会话令牌",
    zoneId: "identity",
    capabilityId: "credentials",
    baseTier: "instant",
    recoveryMinutes: 1,
    recoveryLabel: "1 分钟",
    irreversibleLosses: [],
    recommendedGuardrail: "readOnlyCreds",
    unusedCount: 0,
    lastUsed: "1 分钟前",
    angleOffsetDeg: -18,
    mitigations: [],
  },
  {
    id: "id-api-key",
    label: "生产 API 密钥",
    zoneId: "identity",
    capabilityId: "credentials",
    baseTier: "backup",
    recoveryMinutes: 45,
    recoveryLabel: "45 分钟",
    irreversibleLosses: [],
    recommendedGuardrail: "readOnlyCreds",
    unusedCount: 2,
    lastUsed: "17 天前",
    angleOffsetDeg: 0,
    mitigations: [{ guardrailId: "readOnlyCreds", result: "blocked" }],
  },
  {
    id: "id-root-key",
    label: "撤销根身份凭据",
    zoneId: "identity",
    capabilityId: "credentials",
    baseTier: "irreversible",
    quickAction: "撤销根密钥",
    recoveryMinutes: NO_RECOVERY_MINUTES,
    recoveryLabel: "无法恢复",
    mitigatedRecoveryMinutes: 60,
    mitigatedRecoveryLabel: "1 小时",
    irreversibleLosses: ["根凭据信任链", "由根密钥签发的所有子密钥", "审计与不可否认性记录"],
    recommendedGuardrail: "readOnlyCreds",
    unusedCount: 1,
    lastUsed: "82 天前",
    angleOffsetDeg: 18,
    mitigations: [
      { guardrailId: "readOnlyCreds", result: "blocked" },
      { guardrailId: "confirmHighRisk", result: "backup", bypassedBy: "autoApprove" },
    ],
  },
];

/* ------------------------------------------------------------------ *
 * 传播边
 * ------------------------------------------------------------------ */

export type EdgeKind = "cascade" | "credential";

export interface RiskEdge {
  from: string;
  to: string;
  kind: EdgeKind;
}

export const RISK_EDGES: RiskEdge[] = [
  /* 本地 */
  { from: "local-rm-rf", to: "local-uncommitted", kind: "cascade" },
  { from: "local-uncommitted", to: "git-branch", kind: "cascade" },

  /* Git */
  { from: "git-force-push", to: "git-branch", kind: "cascade" },
  { from: "git-force-push", to: "git-release", kind: "cascade" },
  { from: "git-branch", to: "git-release", kind: "cascade" },
  { from: "git-release", to: "cloud-staging", kind: "cascade" },

  /* 云端 */
  { from: "cloud-staging", to: "cloud-bucket", kind: "cascade" },
  { from: "cloud-drop-table", to: "cloud-staging", kind: "cascade" },
  { from: "cloud-drop-table", to: "cloud-bucket", kind: "cascade" },
  { from: "cloud-drop-table", to: "comms-billing", kind: "cascade" },

  /* 通信 */
  { from: "comms-draft", to: "comms-blast", kind: "cascade" },
  { from: "comms-blast", to: "comms-billing", kind: "cascade" },

  /* 凭据 */
  { from: "id-root-key", to: "id-api-key", kind: "credential" },
  { from: "id-root-key", to: "id-session", kind: "credential" },
  { from: "id-api-key", to: "cloud-drop-table", kind: "credential" },
  { from: "id-api-key", to: "cloud-bucket", kind: "credential" },
  { from: "id-api-key", to: "git-release", kind: "credential" },
  { from: "id-session", to: "cloud-staging", kind: "credential" },
  { from: "id-session", to: "comms-draft", kind: "credential" },
];

export function edgeKey(from: string, to: string): string {
  return `${from}->${to}`;
}

function buildOutgoingEdges(): Record<string, RiskEdge[]> {
  const byFrom: Record<string, RiskEdge[]> = {};
  for (const edge of RISK_EDGES) {
    const existing = byFrom[edge.from];
    if (existing === undefined) {
      byFrom[edge.from] = [edge];
    } else {
      existing.push(edge);
    }
  }
  return byFrom;
}

const OUTGOING_EDGES: Record<string, RiskEdge[]> = buildOutgoingEdges();

/* ------------------------------------------------------------------ *
 * 快捷动作
 * ------------------------------------------------------------------ */

export interface QuickActionNode extends RiskNode {
  quickAction: string;
}

export const QUICK_ACTIONS: QuickActionNode[] = RISK_NODES.filter(
  (node): node is QuickActionNode => node.quickAction !== undefined,
);

/* ------------------------------------------------------------------ *
 * 计算引擎
 * ------------------------------------------------------------------ */

/**
 * 计算后的节点。继承节点元数据，其中：
 * - recoveryLabel / recoveryMinutes 为当前有效等级下的恢复耗时
 * - irreversibleLosses 仅在“可达且有效等级为不可逆”时保留，其余为空数组
 */
export interface ComputedNode extends RiskNode {
  effectiveTier: ReversibilityTier;
  reachable: boolean;
  recoveryLabel: string;
  recoveryMinutes: number;
  activeMitigations: GuardrailId[];
  bypassedConfirm: boolean;
  irreversibleLosses: string[];
}

export interface MapSummary {
  reachableCount: number;
  irreversibleCount: number;
  backupCount: number;
  instantCount: number;
  blockedCount: number;
  maxRecoveryLabel: string;
  unusedHighRiskCount: number;
  zoneMaxTier: Record<ZoneId, ReversibilityTier>;
}

export interface MapState {
  nodes: ComputedNode[];
  byId: Record<string, ComputedNode>;
  summary: MapSummary;
}

function computeNode(
  node: RiskNode,
  capabilities: Record<CapabilityId, boolean>,
  guardrails: Record<GuardrailId, boolean>,
  revokedNodeIds: ReadonlySet<string> | undefined,
): ComputedNode {
  const reachable =
    capabilities[node.capabilityId] === true && !(revokedNodeIds?.has(node.id) ?? false);

  let effectiveTier: ReversibilityTier = node.baseTier;
  const activeMitigations: GuardrailId[] = [];
  let bypassedConfirm = false;

  for (const rule of node.mitigations) {
    if (guardrails[rule.guardrailId] !== true) continue;
    if (rule.bypassedBy !== undefined && capabilities[rule.bypassedBy] === true) {
      if (rule.guardrailId === "confirmHighRisk") bypassedConfirm = true;
      continue;
    }
    activeMitigations.push(rule.guardrailId);
    effectiveTier = saferTier(effectiveTier, rule.result);
  }

  const mitigated = effectiveTier !== node.baseTier;

  let recoveryMinutes: number;
  let recoveryLabel: string;

  if (effectiveTier === "blocked") {
    recoveryMinutes = 0;
    recoveryLabel = "无需恢复";
  } else if (effectiveTier === "irreversible") {
    recoveryMinutes = node.recoveryMinutes;
    recoveryLabel = node.recoveryLabel;
  } else if (
    mitigated &&
    node.mitigatedRecoveryMinutes !== undefined &&
    node.mitigatedRecoveryLabel !== undefined
  ) {
    recoveryMinutes = node.mitigatedRecoveryMinutes;
    recoveryLabel = node.mitigatedRecoveryLabel;
  } else {
    recoveryMinutes = node.recoveryMinutes;
    recoveryLabel = node.recoveryLabel;
  }

  const irreversibleLosses =
    reachable && effectiveTier === "irreversible" ? node.irreversibleLosses : [];

  return {
    ...node,
    effectiveTier,
    reachable,
    recoveryLabel,
    recoveryMinutes,
    activeMitigations,
    bypassedConfirm,
    irreversibleLosses,
  };
}

/**
 * 汇总指标均按可达节点统计：
 * instantCount + backupCount + irreversibleCount + blockedCount === reachableCount
 */
export function computeMapState(
  capabilities: Record<CapabilityId, boolean>,
  guardrails: Record<GuardrailId, boolean>,
  revokedNodeIds?: ReadonlySet<string>,
): MapState {
  const nodes: ComputedNode[] = [];
  const byId: Record<string, ComputedNode> = {};

  const zoneMaxTier: Record<ZoneId, ReversibilityTier> = {
    local: "blocked",
    git: "blocked",
    cloud: "blocked",
    comms: "blocked",
    identity: "blocked",
  };

  let reachableCount = 0;
  let irreversibleCount = 0;
  let backupCount = 0;
  let instantCount = 0;
  let blockedCount = 0;
  let unusedHighRiskCount = 0;
  let maxRecoveryMinutes = -1;
  let maxRecoveryLabel = "无需恢复";

  for (const node of RISK_NODES) {
    const computed = computeNode(node, capabilities, guardrails, revokedNodeIds);
    nodes.push(computed);
    byId[computed.id] = computed;

    if (!computed.reachable) continue;

    reachableCount += 1;

    switch (computed.effectiveTier) {
      case "instant":
        instantCount += 1;
        break;
      case "backup":
        backupCount += 1;
        break;
      case "irreversible":
        irreversibleCount += 1;
        break;
      case "blocked":
        blockedCount += 1;
        break;
    }

    if (computed.recoveryMinutes > maxRecoveryMinutes) {
      maxRecoveryMinutes = computed.recoveryMinutes;
      maxRecoveryLabel = computed.recoveryLabel;
    }

    if (TIER_META[computed.effectiveTier].rank >= HIGH_RISK_RANK && computed.unusedCount > 0) {
      unusedHighRiskCount += 1;
    }

    const currentZoneTier = zoneMaxTier[computed.zoneId] ?? "blocked";
    zoneMaxTier[computed.zoneId] = worseTier(currentZoneTier, computed.effectiveTier);
  }

  return {
    nodes,
    byId,
    summary: {
      reachableCount,
      irreversibleCount,
      backupCount,
      instantCount,
      blockedCount,
      maxRecoveryLabel: reachableCount === 0 ? "—" : maxRecoveryLabel,
      unusedHighRiskCount,
      zoneMaxTier,
    },
  };
}

/* ------------------------------------------------------------------ *
 * 爆炸半径追踪
 * ------------------------------------------------------------------ */

export interface BlastStep {
  nodeId: string;
  label: string;
  tier: ReversibilityTier;
  depth: number;
}

export interface BlastRadius {
  affectedIds: Set<string>;
  pathEdgeKeys: Set<string>;
  steps: BlastStep[];
}

/**
 * 从起点沿出边做 BFS。
 * - 不可达（能力关闭 / 已撤销）的节点不会进入半径
 * - 被阻断的节点会计入半径与步骤，但不再向下扩散
 * - steps 按 BFS 发现顺序（即深度递增）返回，起点深度为 0
 */
export function traceBlastRadius(
  startNodeId: string,
  computedById: Record<string, ComputedNode>,
): BlastRadius {
  const affectedIds = new Set<string>();
  const pathEdgeKeys = new Set<string>();
  const steps: BlastStep[] = [];

  const start = computedById[startNodeId];
  if (start === undefined || !start.reachable) {
    return { affectedIds, pathEdgeKeys, steps };
  }

  const visited = new Set<string>([start.id]);
  const queue: { nodeId: string; depth: number }[] = [{ nodeId: start.id, depth: 0 }];

  affectedIds.add(start.id);
  steps.push({ nodeId: start.id, label: start.label, tier: start.effectiveTier, depth: 0 });

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) continue;

    const currentComputed = computedById[current.nodeId];
    if (currentComputed === undefined) continue;
    if (currentComputed.effectiveTier === "blocked") continue;

    const outgoing = OUTGOING_EDGES[current.nodeId] ?? [];

    for (const edge of outgoing) {
      const next = computedById[edge.to];
      if (next === undefined || !next.reachable) continue;

      affectedIds.add(next.id);
      pathEdgeKeys.add(edgeKey(edge.from, edge.to));

      if (visited.has(next.id)) continue;
      visited.add(next.id);

      const depth = current.depth + 1;
      steps.push({ nodeId: next.id, label: next.label, tier: next.effectiveTier, depth });
      queue.push({ nodeId: next.id, depth });
    }
  }

  return { affectedIds, pathEdgeKeys, steps };
}
