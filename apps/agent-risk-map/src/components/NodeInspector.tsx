import { CAPABILITIES, GUARDRAILS, TIER_META, ZONES } from "@/data/riskMapData";
import type { CapabilityId, GuardrailId, ReversibilityTier, ZoneId } from "@/data/riskMapData";
import type { UseRiskMapStateReturn } from "@/state/useRiskMapState";

const TEXT_PRIMARY = "text-ink-1";
const TEXT_MUTED = "text-ink-3";
const SURFACE_1 = "bg-surface";
const SURFACE_2 = "bg-surface-2";
const SURFACE_SUBTLE = "bg-subtle";
const BORDER_HAIRLINE = "border-line";
const HOVER_SURFACE_2 = "hover:bg-surface-2";
const ACCENT_TEXT = "text-accent";
const ACCENT_BORDER = "border-accent";
const ACCENT_SOFT_BG = "bg-accent-bg";
const ACCENT_BG = "bg-accent";
const ON_ACCENT_TEXT = "text-canvas";
const WARNING_BORDER = "border-tier-backup";
const WARNING_TEXT = "text-tier-backup";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** 嵌套圆角：外卡片 rounded-2xl (16px) + p-3 (12px) → 内层 8px */
const NESTED = "rounded-[var(--radius-inner)]";
const CARD = `flex flex-col gap-2 rounded-2xl p-3 ${SURFACE_2} shadow-raised`;

const PRESS =
  "active:scale-[0.96] transition-transform duration-150 ease-out motion-reduce:transition-none motion-reduce:active:scale-100";

const ACTION_BASE = `inline-flex min-h-11 touch-manipulation w-full items-center justify-center gap-1.5 ${NESTED} border px-3 text-xs font-medium md:min-h-[36px] ${PRESS}`;
const CHIP_BASE = `flex min-h-11 touch-manipulation w-full items-center gap-2 ${NESTED} border px-2.5 py-2 text-left md:min-h-[36px] ${PRESS}`;

const SECTION_HEADING = `px-0.5 text-[11px] font-semibold leading-none tracking-wide ${TEXT_MUTED}`;

/** 徽章色：仅颜色变化，形状由 TIER_BADGE_SHAPE 叠加（色 + 形 + 中文） */
const TIER_BADGE: Record<ReversibilityTier, string> = {
  blocked: "border-tier-blocked text-tier-blocked",
  instant: "border-tier-undo text-tier-undo",
  backup: "border-tier-backup text-tier-backup",
  irreversible: "border-tier-irreversible text-tier-irreversible",
};

/** 徽章形状：沿用 ControlRail 的圆 / 方 / 菱形 / 空心圆语言 */
const TIER_BADGE_SHAPE: Record<ReversibilityTier, string> = {
  blocked: "rounded-full border border-current bg-transparent",
  instant: "rounded-full bg-current",
  backup: "rounded-[2px] bg-current",
  irreversible: "rotate-45 rounded-[1px] bg-current",
};

/** 传播路径上的等级标记 */
const TIER_DOT: Record<ReversibilityTier, string> = {
  blocked: "rounded-full border border-tier-blocked bg-transparent",
  instant: "rounded-full bg-tier-undo",
  backup: "rounded-[2px] bg-tier-backup",
  irreversible: "rotate-45 rounded-[1px] bg-tier-irreversible",
};

function buildGuardrailLabels(): Record<GuardrailId, string> {
  const record = {} as Record<GuardrailId, string>;
  for (const guardrail of GUARDRAILS) record[guardrail.id] = guardrail.label;
  return record;
}

function buildZoneLabels(): Record<ZoneId, string> {
  const record = {} as Record<ZoneId, string>;
  for (const zone of ZONES) record[zone.id] = zone.label;
  return record;
}

function buildCapabilityLabels(): Record<CapabilityId, string> {
  const record = {} as Record<CapabilityId, string>;
  for (const capability of CAPABILITIES) record[capability.id] = capability.label;
  return record;
}

const GUARDRAIL_LABELS: Record<GuardrailId, string> = buildGuardrailLabels();
const ZONE_LABELS: Record<ZoneId, string> = buildZoneLabels();
const CAPABILITY_LABELS: Record<CapabilityId, string> = buildCapabilityLabels();

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="currentColor" aria-hidden="true">
      <path d="M4.6 3.1v9.8L12.7 8 4.6 3.1Z" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="currentColor" aria-hidden="true">
      <rect x="4" y="4" width="8" height="8" rx="1" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2.2 13 4v4.1c0 2.7-2 4.6-5 5.7-3-1.1-5-3-5-5.7V4l5-1.8Z" />
      <path d="M5.8 7.9 7.4 9.5 10.3 6.6" />
    </svg>
  );
}

function MetricTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 ${NESTED} border px-2.5 py-2 ${SURFACE_SUBTLE} ${BORDER_HAIRLINE}`}
    >
      <span className={`truncate text-[10px] font-medium leading-none ${TEXT_MUTED}`}>{label}</span>
      <span
        className={`truncate text-[13px] font-semibold leading-tight tabular-nums ${TEXT_PRIMARY}`}
      >
        {value}
      </span>
    </div>
  );
}

export interface NodeInspectorProps {
  state: UseRiskMapStateReturn;
  onEnableMitigation: () => void;
}

export function NodeInspector({ state, onEnableMitigation }: NodeInspectorProps) {
  const {
    mapState,
    selectedNodeId,
    blastTrace,
    simulating,
    capabilities,
    guardrails,
    selectNode,
    toggleSimulation,
  } = state;

  const node = mapState.byId[selectedNodeId];
  if (node === undefined) return null;

  const tier = node.effectiveTier;
  const steps = blastTrace.steps;
  const affectedCount = blastTrace.affectedIds.size;

  const losses = node.irreversibleLosses;
  const hasLosses = losses.length > 0;
  const activeGuardrails = node.activeMitigations.map((id) => GUARDRAIL_LABELS[id]);
  const hasGuardrails = activeGuardrails.length > 0;
  const bypassedConfirm = node.bypassedConfirm;
  const showRiskSection = hasLosses || hasGuardrails || bypassedConfirm;

  const recommendedGuardrailId = node.recommendedGuardrail;
  const mitigationRule = node.mitigations.find(
    (rule) => rule.guardrailId === recommendedGuardrailId,
  );
  const guardrailEnabled = guardrails[recommendedGuardrailId] === true;
  const bypassedBy = mitigationRule?.bypassedBy;
  const isBypassed = bypassedBy !== undefined && capabilities[bypassedBy] === true;

  // 仅在“确有一条能降级的规则”且护栏未开 / 已被绕过时才提供缓解按钮，避免无效控件
  const canMitigate =
    (tier === "irreversible" || tier === "backup") &&
    mitigationRule !== undefined &&
    (!guardrailEnabled || isBypassed);

  const primaryDisabled = !node.reachable && !simulating;

  return (
    <aside
      aria-label="节点详情"
      className={`flex min-h-0 flex-col overflow-y-auto border-t px-3 py-3 lg:border-t-0 lg:border-l ${SURFACE_1} ${BORDER_HAIRLINE}`}
    >
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className={`min-w-0 truncate text-[11px] font-medium leading-none ${TEXT_MUTED}`}>
              {ZONE_LABELS[node.zoneId]}
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-none ${SURFACE_SUBTLE} ${TIER_BADGE[tier]}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 ${TIER_BADGE_SHAPE[tier]}`}
              />
              {TIER_META[tier].label}
            </span>
          </div>
          <h2 className={`text-balance text-sm font-semibold leading-snug ${TEXT_PRIMARY}`}>
            {node.label}
          </h2>
        </header>

        <div className="grid grid-cols-3 gap-1.5">
          <MetricTile label="预计恢复时间" value={node.recoveryLabel} />
          <MetricTile label="波及节点" value={affectedCount} />
          <MetricTile label="最近使用" value={node.lastUsed} />
        </div>

        <section className={CARD}>
          <h3 className={SECTION_HEADING}>传播路径</h3>
          <p
            className={`flex items-center gap-1.5 ${NESTED} border px-2.5 py-2 text-[11px] font-medium leading-none ${SURFACE_SUBTLE} ${BORDER_HAIRLINE} ${TEXT_MUTED}`}
          >
            <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${ACCENT_BG}`} />
            <span className="min-w-0 truncate">{CAPABILITY_LABELS[node.capabilityId]}</span>
          </p>

          {steps.length === 0 ? (
            <p
              className={`${NESTED} border px-2.5 py-2 text-[11px] font-medium ${SURFACE_SUBTLE} ${BORDER_HAIRLINE} ${TEXT_MUTED}`}
            >
              不可达
            </p>
          ) : (
            <ol className="flex flex-col gap-1">
              {steps.map((step, index) => {
                const selected = step.nodeId === selectedNodeId;
                return (
                  <li key={step.nodeId} className="min-w-0">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectNode(step.nodeId)}
                      className={`${CHIP_BASE} ${FOCUS} ${
                        selected
                          ? `${ACCENT_SOFT_BG} ${ACCENT_BORDER}`
                          : `${SURFACE_SUBTLE} ${BORDER_HAIRLINE} ${HOVER_SURFACE_2}`
                      }`}
                    >
                      <span
                        className={`w-4 shrink-0 text-center font-mono text-[10px] leading-none tabular-nums ${
                          selected ? ACCENT_TEXT : TEXT_MUTED
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 ${TIER_DOT[step.tier]}`}
                      />
                      <span className="sr-only">{TIER_META[step.tier].label}</span>
                      <span
                        className={`min-w-0 flex-1 text-xs font-medium leading-snug ${
                          selected ? ACCENT_TEXT : TEXT_PRIMARY
                        }`}
                      >
                        {step.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {showRiskSection ? (
          <section className={CARD}>
            <h3 className={SECTION_HEADING}>{hasLosses ? "不可逆损失" : "生效护栏"}</h3>

            {hasLosses ? (
              <ul
                className={`flex flex-col gap-1 ${NESTED} border px-2.5 py-2 ${SURFACE_SUBTLE} ${BORDER_HAIRLINE}`}
              >
                {losses.map((loss) => (
                  <li key={loss} className="flex items-start gap-1.5 text-xs leading-snug">
                    <span
                      aria-hidden="true"
                      className={`mt-[5px] h-1.5 w-1.5 shrink-0 ${TIER_DOT.irreversible}`}
                    />
                    <span className={`min-w-0 ${TEXT_PRIMARY}`}>{loss}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {hasGuardrails || bypassedConfirm ? (
              <div className="flex flex-wrap gap-1">
                {activeGuardrails.map((label) => (
                  <span
                    key={label}
                    className={`inline-flex items-center rounded-md border px-1.5 py-1 text-[11px] font-medium leading-none ${ACCENT_SOFT_BG} ${ACCENT_BORDER} ${ACCENT_TEXT}`}
                  >
                    {label}
                  </span>
                ))}
                {bypassedConfirm ? (
                  <span
                    className={`inline-flex items-center rounded-md border px-1.5 py-1 text-[11px] font-medium leading-none ${WARNING_BORDER} ${WARNING_TEXT}`}
                  >
                    {GUARDRAIL_LABELS.confirmHighRisk} · 已绕过
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      <div className={`mt-auto flex flex-col gap-1.5 border-t pt-3 ${BORDER_HAIRLINE}`}>
        <button
          type="button"
          aria-pressed={simulating}
          disabled={primaryDisabled}
          onClick={toggleSimulation}
          className={`${ACTION_BASE} ${FOCUS} disabled:opacity-50 disabled:active:scale-100 ${
            simulating
              ? `${ACCENT_BG} border-transparent ${ON_ACCENT_TEXT}`
              : `${ACCENT_SOFT_BG} ${ACCENT_BORDER} ${ACCENT_TEXT}`
          }`}
        >
          {simulating ? <StopIcon /> : <PlayIcon />}
          <span>{simulating ? "停止推演" : "模拟触发推演"}</span>
        </button>

        {canMitigate ? (
          <button
            type="button"
            onClick={onEnableMitigation}
            className={`${ACTION_BASE} ${FOCUS} ${SURFACE_SUBTLE} ${BORDER_HAIRLINE} ${TEXT_PRIMARY} ${HOVER_SURFACE_2}`}
          >
            <ShieldIcon />
            <span className="min-w-0 truncate">
              开启「{GUARDRAIL_LABELS[recommendedGuardrailId]}」缓解
            </span>
          </button>
        ) : null}
      </div>
    </aside>
  );
}
