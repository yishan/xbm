import { useCallback, useEffect, useMemo, useState } from "react";

import { LabScreen } from "./screens/LabScreen";
import { SpecScreen } from "./screens/SpecScreen";
import { Segmented, useTheme } from "./ui/controls";
import type { SegmentedOption } from "./ui/controls";
import {
  DEFAULT_LAB_STATE,
  decodeStateFromHash,
  detectColrv1Support,
  encodeStateToHash,
} from "./data/presets";
import type { ColorScheme, LabState } from "./data/presets";

/* ============================================================
   类型与常量
   ============================================================ */

type ScreenId = "lab" | "spec";

const SCREEN_OPTIONS: ReadonlyArray<SegmentedOption<ScreenId>> = [
  { value: "lab", label: "调参台" },
  { value: "spec", label: "零 JS 实测" },
];

const FOOTER_LINK =
  "underline decoration-border underline-offset-2 transition-colors duration-150 ease-out hover:text-foreground motion-reduce:transition-none";

const TOGGLE_BUTTON =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border border-border bg-surface-raised px-3 text-[13px] font-medium text-foreground shadow-[var(--shadow-raised)] transition-[transform,background-color,border-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-[34px]";

/* ============================================================
   URL 状态
   ============================================================ */

function readInitialLabState(): LabState {
  if (typeof window === "undefined") return DEFAULT_LAB_STATE;
  return { ...DEFAULT_LAB_STATE, ...decodeStateFromHash(window.location.hash) };
}

function readInitialScreen(): ScreenId {
  if (typeof window === "undefined") return "lab";
  const params = new URLSearchParams(window.location.hash.replace(/^[#?]+/, ""));
  return params.get("view") === "spec" ? "spec" : "lab";
}

function buildShareHash(labState: LabState, screen: ScreenId): string {
  const params = new URLSearchParams(encodeStateToHash(labState));
  params.set("view", screen);
  return params.toString();
}

/* ============================================================
   图标
   ============================================================ */

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    >
      <circle cx="8" cy="8" r="3.1" />
      <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" />
    </svg>
  );
}

/* ============================================================
   主题切换
   ============================================================ */

type ThemeToggleProps = {
  theme: ColorScheme;
  onToggle: () => void;
};

function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const dark = theme === "dark";
  const label = dark ? "切换到浅色主题" : "切换到深色主题";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={TOGGLE_BUTTON}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
      <span className="hidden sm:inline">{dark ? "浅色" : "深色"}</span>
    </button>
  );
}

/* ============================================================
   应用外壳
   ============================================================ */

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [screen, setScreen] = useState<ScreenId>(readInitialScreen);
  const [labState, setLabState] = useState<LabState>(readInitialLabState);

  const supportsColrv1 = useMemo(() => detectColrv1Support(), []);

  const shareHash = useMemo(
    () => buildShareHash(labState, screen),
    [labState, screen],
  );

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const { origin, pathname, search } = window.location;
    return `${origin}${pathname}${search}#${shareHash}`;
  }, [shareHash]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", `${pathname}${search}#${shareHash}`);
  }, [shareHash]);

  const handleReset = useCallback(() => {
    setLabState(DEFAULT_LAB_STATE);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:h-14 sm:flex-nowrap sm:px-6 sm:py-0">
          <h1 className="text-[15px] font-semibold tracking-tight text-foreground">
            Geist Mono Highlight
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <Segmented
              label="视图"
              value={screen}
              options={SCREEN_OPTIONS}
              onChange={setScreen}
            />
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </div>
      </header>

      <main
        id="main"
        className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-5 pb-16 sm:px-6 sm:py-7"
      >
        {screen === "lab" ? (
          <LabScreen
            colorScheme={theme}
            labState={labState}
            onChange={setLabState}
            onReset={handleReset}
            shareUrl={shareUrl}
            supportsColrv1={supportsColrv1}
          />
        ) : (
          <SpecScreen
            colorScheme={theme}
            tint={labState.tint}
            blend={labState.blend}
          />
        )}
      </main>

      <footer className="mx-auto w-full max-w-[1240px] px-4 pb-10 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-[140px] text-[11px] text-muted-foreground">
          <a
            href="https://geist-mono-highlight.vercel.app"
            target="_blank"
            rel="noreferrer noopener"
            className={FOOTER_LINK}
          >
            Shu Ding & Vercel
          </a>
          <a
            href="https://github.com/vercel-labs/gpu-lexer"
            target="_blank"
            rel="noreferrer noopener"
            className={FOOTER_LINK}
          >
            gpu-lexer
          </a>
          <span>SIL OFL-1.1 / MIT</span>
          <span>示例数据</span>
        </div>
      </footer>
    </div>
  );
}
