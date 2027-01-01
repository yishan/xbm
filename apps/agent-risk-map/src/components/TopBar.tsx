import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { PRESETS } from "@/data/riskMapData";
import type { UseRiskMapStateReturn, ViewMode } from "@/state/useRiskMapState";

const VIEW_TABS: ReadonlyArray<{ id: ViewMode; label: string }> = [
  { id: "topo", label: "风险地形图" },
  { id: "flow", label: "权限流向图" },
];

const TEXT_PRIMARY = "text-ink-1";
const TEXT_MUTED = "text-ink-3";
const SURFACE_1 = "bg-surface";
const SURFACE_SUBTLE = "bg-subtle";
const SURFACE_RAISED = "bg-surface shadow-raised";
const BORDER_HAIRLINE = "border-line";
const ACCENT_TEXT = "text-accent";
const ACCENT_SOFT_BG = "bg-accent-bg";
const HOVER_SURFACE_2 = "hover:bg-surface-2";
const HOVER_TEXT_PRIMARY = "hover:text-ink-1";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const PRESS =
  "active:scale-[0.96] transition-transform duration-150 ease-out motion-reduce:transition-none motion-reduce:active:scale-100";

const BUTTON_BASE = `inline-flex min-h-11 touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-inner)] px-2.5 text-xs font-medium md:min-h-[36px] ${PRESS}`;
const PRESET_BUTTON_BASE = `inline-flex min-h-11 touch-manipulation items-center whitespace-nowrap rounded-[var(--radius-inner)] px-2.5 text-xs font-medium md:min-h-[34px] ${PRESS}`;
const TAB_BUTTON_BASE = `inline-flex min-h-11 touch-manipulation items-center whitespace-nowrap rounded-md px-3 text-xs font-medium md:min-h-[32px] ${PRESS}`;

function TelemetryPill({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <span
      className={`inline-flex touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-inner)] px-2 py-1 text-[11px] leading-none tabular-nums ${SURFACE_SUBTLE}`}
    >
      <span className={TEXT_MUTED}>{label}</span>
      <span className={`font-semibold ${TEXT_PRIMARY}`}>{value}</span>
    </span>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

function LinkIcon() {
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
      <path d="M6.8 9.2a2.5 2.5 0 0 0 3.5 0l1.9-1.9a2.5 2.5 0 0 0-3.5-3.5L7.6 4.9" />
      <path d="M9.2 6.8a2.5 2.5 0 0 0-3.5 0L3.8 8.7a2.5 2.5 0 0 0 3.5 3.5l1.1-1.1" />
    </svg>
  );
}

function ResetIcon() {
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
      <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2" />
      <path d="M3.5 2.8v2.7h2.7" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="2.75" />
      <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M13.25 9.9A5.5 5.5 0 0 1 6.1 2.75a5.5 5.5 0 1 0 7.15 7.15Z" />
    </svg>
  );
}

export interface TopBarProps {
  state: UseRiskMapStateReturn;
}

export function TopBar({ state }: TopBarProps) {
  const {
    mapState,
    view,
    setView,
    activePresetId,
    applyPreset,
    theme,
    toggleTheme,
    reset,
    copyShareUrl,
  } = state;
  const summary = mapState.summary;

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const presetRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleShare = async () => {
    const ok = await copyShareUrl();
    if (!ok) return;

    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1500);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();

    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + delta + VIEW_TABS.length) % VIEW_TABS.length;
    const nextTab = VIEW_TABS[nextIndex];
    if (nextTab === undefined) return;

    setView(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handlePresetKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp"
    ) {
      return;
    }
    event.preventDefault();

    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = (index + delta + PRESETS.length) % PRESETS.length;
    const nextPreset = PRESETS[nextIndex];
    if (nextPreset === undefined) return;

    applyPreset(nextPreset.id);
    presetRefs.current[nextIndex]?.focus();
  };

  const rovingPresetId = activePresetId ?? PRESETS[0]?.id;

  return (
    <header
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 md:gap-x-4 md:px-4 ${SURFACE_1} ${BORDER_HAIRLINE}`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h1 className={`text-balance text-[15px] font-semibold leading-none tracking-tight ${TEXT_PRIMARY}`}>
          Agent 风险地图
        </h1>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium leading-none ${SURFACE_SUBTLE} ${TEXT_MUTED}`}
        >
          示例数据
        </span>
        <div className="hidden flex-wrap items-center gap-1.5 md:flex" aria-live="polite">
          <TelemetryPill label="可达节点" value={summary.reachableCount} />
          <TelemetryPill label="不可逆节点" value={summary.irreversibleCount} />
          <TelemetryPill label="最长恢复时间" value={summary.maxRecoveryLabel} />
        </div>
      </div>

      <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="视图切换"
          className={`inline-flex rounded-lg p-1 ${SURFACE_SUBTLE}`}
        >
          {VIEW_TABS.map((tab, index) => {
            const selected = view === tab.id;
            return (
              <button
                key={tab.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setView(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`${TAB_BUTTON_BASE} ${FOCUS} ${
                  selected
                    ? `${SURFACE_RAISED} ${TEXT_PRIMARY} shadow-sm`
                    : `${TEXT_MUTED} ${HOVER_TEXT_PRIMARY} ${HOVER_SURFACE_2}`
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div role="radiogroup" aria-label="权限预设" className="flex flex-wrap items-center gap-1">
          {PRESETS.map((preset, index) => {
            const checked = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                ref={(element) => {
                  presetRefs.current[index] = element;
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={preset.id === rovingPresetId ? 0 : -1}
                onClick={() => applyPreset(preset.id)}
                onKeyDown={(event) => handlePresetKeyDown(event, index)}
                className={`${PRESET_BUTTON_BASE} ${FOCUS} ${
                  checked
                    ? `${ACCENT_SOFT_BG} ${ACCENT_TEXT}`
                    : `${TEXT_MUTED} ${HOVER_TEXT_PRIMARY} ${HOVER_SURFACE_2}`
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-live="polite"
            aria-label={copied ? "链接已复制" : "复制分享链接"}
            onClick={() => {
              void handleShare();
            }}
            className={`${BUTTON_BASE} ${FOCUS} ${
              copied
                ? `${ACCENT_SOFT_BG} ${ACCENT_TEXT}`
                : `${SURFACE_SUBTLE} ${TEXT_PRIMARY} ${HOVER_SURFACE_2}`
            }`}
          >
            {copied ? <CheckIcon /> : <LinkIcon />}
            <span className="hidden sm:inline">{copied ? "已复制" : "分享链接"}</span>
          </button>

          <button
            type="button"
            aria-label="重置"
            onClick={reset}
            className={`${BUTTON_BASE} ${FOCUS} ${SURFACE_SUBTLE} ${TEXT_PRIMARY} ${HOVER_SURFACE_2}`}
          >
            <ResetIcon />
            <span className="hidden sm:inline">重置</span>
          </button>

          <button
            type="button"
            aria-label={theme === "dark" ? "当前深色，切换到浅色" : "当前浅色，切换到深色"}
            onClick={toggleTheme}
            className={`${BUTTON_BASE} ${FOCUS} ${SURFACE_SUBTLE} ${TEXT_PRIMARY} ${HOVER_SURFACE_2}`}
          >
            {theme === "dark" ? <MoonIcon /> : <SunIcon />}
            <span className="hidden sm:inline">{theme === "dark" ? "深色" : "浅色"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
