import { CAPABILITIES, GUARDRAILS, QUICK_ACTIONS, TIER_META } from "@/data/riskMapData";
import type { ReversibilityTier } from "@/data/riskMapData";
import type { UseRiskMapStateReturn } from "@/state/useRiskMapState";

const TEXT_PRIMARY = "text-ink-1";
const TEXT_MUTED = "text-ink-3";
const SURFACE_1 = "bg-surface";
const SURFACE_SUBTLE = "bg-subtle";
const BORDER_HAIRLINE = "border-line";
const HOVER_SURFACE_2 = "hover:bg-surface-2";
const ACCENT_TEXT = "text-accent";
const ACCENT_BORDER = "border-accent";
const ACCENT_SOFT_BG = "bg-accent-bg";
const ACCENT_BG = "bg-accent";
const TRACK_OFF = "bg-line-strong";
const SWITCH_THUMB = "bg-surface";
const WARNING_BADGE = "border-tier-backup text-tier-backup";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const SECTION_CLASS = `border-t px-3 py-3 first:border-t-0 ${BORDER_HAIRLINE}`;
const SECTION_HEADING = `mb-2 px-1 text-[11px] font-semibold leading-none tracking-wide ${TEXT_MUTED}`;

const PRESS =
  "active:scale-[0.96] transition-transform duration-150 ease-out motion-reduce:transition-none motion-reduce:active:scale-100";

const SWITCH_ROW_BASE = `flex min-h-11 touch-manipulation w-full items-center justify-between gap-3 rounded-[var(--radius-inner)] px-2.5 py-2 text-left md:min-h-[36px] ${PRESS}`;
const QUICK_ACTION_BASE = `flex min-h-11 touch-manipulation w-full items-center gap-2 rounded-[var(--radius-inner)] border px-2.5 py-2 text-left md:min-h-[36px] ${PRESS}`;

const TIER_DOT: Record<ReversibilityTier, string> = {
  blocked: "rounded-full border border-tier-blocked bg-transparent",
  instant: "rounded-full bg-tier-undo",
  backup: "rounded-[2px] bg-tier-backup",
  irreversible: "rotate-45 rounded-[1px] bg-tier-irreversible",
};

function WarningIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0 text-tier-backup"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 2.25 14 13H2L8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path d="M8 6v3.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="8" cy="11.25" r="0.75" fill="currentColor" />
    </svg>
  );
}

function SwitchRow({
  label,
  checked,
  onToggle,
  warning = false,
  badge,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  warning?: boolean;
  badge?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`${SWITCH_ROW_BASE} ${FOCUS} ${HOVER_SURFACE_2}`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className={`truncate text-sm font-medium ${TEXT_PRIMARY}`}>{label}</span>
        {warning ? <WarningIcon /> : null}
        {badge !== undefined ? (
          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none ${WARNING_BADGE}`}
          >
            {badge}
          </span>
        ) : null}
      </span>

      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 ${checked ? ACCENT_BG : TRACK_OFF}`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150 ease-out motion-reduce:transition-none ${SWITCH_THUMB} ${
            checked ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}

export interface ControlRailProps {
  state: UseRiskMapStateReturn;
}

export function ControlRail({ state }: ControlRailProps) {
  const { capabilities, guardrails, mapState, selectedNodeId, toggleCapability, toggleGuardrail, selectNode } =
    state;

  return (
    <aside
      className={`flex min-h-0 flex-col overflow-y-auto ${SURFACE_1}`}
      aria-label="控制面板"
    >
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_HEADING}>Agent 能力授权</h2>
        <div className="flex flex-col gap-0.5">
          {CAPABILITIES.map((capability) => {
            const checked = capabilities[capability.id];
            return (
              <SwitchRow
                key={capability.id}
                label={capability.label}
                checked={checked}
                onToggle={() => toggleCapability(capability.id)}
                warning={capability.id === "autoApprove" && checked}
              />
            );
          })}
        </div>
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_HEADING}>防护护栏</h2>
        <div className="flex flex-col gap-0.5">
          {GUARDRAILS.map((guardrail) => {
            const checked = guardrails[guardrail.id];
            const bypassed =
              guardrail.id === "confirmHighRisk" && checked && capabilities.autoApprove;
            return (
              <SwitchRow
                key={guardrail.id}
                label={guardrail.label}
                checked={checked}
                onToggle={() => toggleGuardrail(guardrail.id)}
                badge={bypassed ? "已绕过" : undefined}
              />
            );
          })}
        </div>
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_HEADING}>高危动作推演</h2>
        <div className="flex flex-col gap-1">
          {QUICK_ACTIONS.map((action) => {
            const computed = mapState.byId[action.id];
            const tier = computed?.effectiveTier ?? action.baseTier;
            const selected = selectedNodeId === action.id;

            return (
              <button
                key={action.id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectNode(action.id, true)}
                className={`${QUICK_ACTION_BASE} ${FOCUS} ${
                  selected
                    ? `${ACCENT_SOFT_BG} ${ACCENT_BORDER}`
                    : `${SURFACE_SUBTLE} ${BORDER_HAIRLINE} ${HOVER_SURFACE_2}`
                }`}
              >
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${TIER_DOT[tier]}`} />
                <span className="sr-only">{TIER_META[tier].label}</span>
                <code
                  className={`min-w-0 truncate font-mono text-[11px] font-medium leading-none ${
                    selected ? ACCENT_TEXT : TEXT_PRIMARY
                  }`}
                >
                  {action.quickAction}
                </code>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
