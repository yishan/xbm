import type { ReactElement } from "react";
import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { IconButton, ReplayIcon } from "./controls";
import { SPEEDS } from "./state";
import type { Screen } from "./state";

function LinkIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function ResetIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className="size-4"
      aria-hidden="true"
    >
      <path
        d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SunIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className="size-4"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="2.5" />
      <path
        d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3 3l1.5 1.5M12 12l1.5 1.5M13 3l-1.5 1.5M4 12l-1.5 1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon(): ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className="size-4"
      aria-hidden="true"
    >
      <path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7Z" />
    </svg>
  );
}

type ScreenOption = {
  value: Screen;
  label: string;
  controls: string;
  tabId: string;
};

const SCREEN_OPTIONS: ScreenOption[] = [
  { value: "lab", label: "12 principles", controls: "screen-lab", tabId: "tab-lab" },
  { value: "dashboard", label: "数据大屏动效", controls: "screen-dashboard", tabId: "tab-dashboard" },
];

type SpeedOption = {
  value: number;
  label: string;
};

const SPEED_OPTIONS: SpeedOption[] = SPEEDS.map((speed) => ({
  value: speed,
  label: `${speed}×`,
}));

export function TopBar(props: {
  screen: Screen;
  onScreen: (s: Screen) => void;
  speed: number;
  onSpeed: (x: number) => void;
  onReplay: () => void;
  onCopy: () => void;
  onReset: (() => void) | null;
  dark: boolean;
  onTheme: () => void;
}): ReactElement {
  const { screen, onScreen, speed, onSpeed, onReplay, onCopy, onReset, dark, onTheme } = props;

  const screenRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const speedRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedScreenIdx = SCREEN_OPTIONS.findIndex((opt) => opt.value === screen);
  const selectedSpeedIdx = SPEED_OPTIONS.findIndex((opt) => opt.value === speed);

  function handleScreenKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % SCREEN_OPTIONS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + SCREEN_OPTIONS.length) % SCREEN_OPTIONS.length;
    } else {
      return;
    }

    e.preventDefault();
    const next = SCREEN_OPTIONS[nextIdx];
    screenRefs.current[nextIdx]?.focus();
    onScreen(next.value);
  }

  function handleSpeedKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % SPEED_OPTIONS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + SPEED_OPTIONS.length) % SPEED_OPTIONS.length;
    } else {
      return;
    }

    e.preventDefault();
    const next = SPEED_OPTIONS[nextIdx];
    speedRefs.current[nextIdx]?.focus();
    onSpeed(next.value);
  }

  return (
    <header className="sm:sticky top-0 z-10 bg-background border-b border-border">
      <div className="mx-auto max-w-[1280px] px-4 flex flex-wrap items-center gap-x-3 gap-y-2 py-2 h-auto sm:h-14">
        <h1 className="text-sm font-semibold me-auto order-1">Animation principles</h1>

        <div className="flex items-center gap-1 shrink-0 order-2 sm:order-5">
          <IconButton label="Copy link" onClick={onCopy}>
            <LinkIcon />
          </IconButton>

          {onReset && (
            <IconButton label="Reset" onClick={onReset}>
              <ResetIcon />
            </IconButton>
          )}

          <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={onTheme}>
            {dark ? <SunIcon /> : <MoonIcon />}
          </IconButton>
        </div>

        <div className="order-3 w-full sm:w-auto sm:order-2 flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Screen"
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex rounded-full bg-surface-raised p-0.5"
          >
            {SCREEN_OPTIONS.map((opt, idx) => {
              const active = idx === selectedScreenIdx;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    screenRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={opt.tabId}
                  aria-selected={active}
                  aria-controls={opt.controls}
                  tabIndex={active ? 0 : -1}
                  onClick={() => onScreen(opt.value)}
                  onKeyDown={(e) => handleScreenKeyDown(e, idx)}
                  className={`h-7 px-3 whitespace-nowrap text-xs font-medium rounded-full pointer-coarse:h-11 pointer-coarse:min-w-11 transition-colors duration-150 ease-out ${
                    active ? "bg-surface-inset text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div
            role="radiogroup"
            aria-label="Speed"
            className="rounded-full bg-surface-raised p-0.5 inline-flex"
          >
            {SPEED_OPTIONS.map((opt, idx) => {
              const checked = idx === selectedSpeedIdx;
              return (
                <button
                  key={opt.value}
                  ref={(el) => {
                    speedRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => onSpeed(opt.value)}
                  onKeyDown={(e) => handleSpeedKeyDown(e, idx)}
                  className={`h-7 px-3 text-xs font-medium rounded-full pointer-coarse:h-11 pointer-coarse:min-w-11 transition-colors duration-150 ease-out ${
                    checked ? "bg-surface-inset text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onReplay}
            className="h-8 px-3 rounded-full bg-brand text-brand-foreground text-sm font-medium pointer-coarse:h-11 active:scale-[0.96] transition-[scale] duration-150 ease-out inline-flex items-center gap-1.5"
          >
            <ReplayIcon />
            Replay
          </button>
        </div>
      </div>
    </header>
  );
}
