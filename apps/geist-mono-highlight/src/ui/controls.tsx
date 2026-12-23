import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { ColorScheme } from "../data/presets";

/* ============================================================
   工具
   ============================================================ */

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const PRESS_FEEDBACK =
  "active:scale-[0.96] motion-reduce:active:scale-100 motion-reduce:transition-none";

/* 触控目标：移动端 >= 44px，sm 起收紧到 34px */
const TOUCH_TARGET = "min-h-[44px] sm:min-h-[34px]";

/* 显式属性过渡，绝不用 transition-all */
const CONTROL_TRANSITION =
  "transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out motion-reduce:transition-none";

/* ============================================================
   主题
   ============================================================ */

const STORAGE_KEY = "gmh-theme";

function readStoredTheme(): ColorScheme | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* 隐私模式或存储被禁用 */
  }
  return null;
}

function systemScheme(): ColorScheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export type ThemeController = {
  theme: ColorScheme;
  followsSystem: boolean;
  setTheme: (next: ColorScheme) => void;
  toggleTheme: () => void;
};

export function useTheme(): ThemeController {
  const [theme, setThemeValue] = useState<ColorScheme>(
    () => readStoredTheme() ?? systemScheme(),
  );
  const [followsSystem, setFollowsSystem] = useState<boolean>(
    () => readStoredTheme() === null,
  );
  const suppressTimer = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (!followsSystem) return;
    if (typeof window.matchMedia !== "function") return;

    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setThemeValue(event.matches ? "dark" : "light");
    };

    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [followsSystem]);

  useEffect(() => {
    return () => {
      if (suppressTimer.current !== null) {
        window.clearTimeout(suppressTimer.current);
        suppressTimer.current = null;
      }
    };
  }, []);

  const applyTheme = useCallback((next: ColorScheme) => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    setThemeValue(next);

    if (suppressTimer.current !== null) {
      window.clearTimeout(suppressTimer.current);
    }
    suppressTimer.current = window.setTimeout(() => {
      root.classList.remove("theme-switching");
      suppressTimer.current = null;
    }, 120);
  }, []);

  const setTheme = useCallback(
    (next: ColorScheme) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* 忽略写入失败 */
      }
      setFollowsSystem(false);
      applyTheme(next);
    },
    [applyTheme],
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  return { theme, followsSystem, setTheme, toggleTheme };
}

/* ============================================================
   减少动态效果
   ============================================================ */

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(query.matches);

    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/* ============================================================
   滑块
   ============================================================ */

export type SliderProps = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  disabled?: boolean;
  className?: string;
};

export function Slider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  disabled = false,
  className,
}: SliderProps) {
  const shown = format ? format(value) : String(value);

  return (
    <div className={cx("flex w-full flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={id}
          className="select-none text-[13px] font-medium text-foreground"
        >
          {label}
        </label>
        <output
          htmlFor={id}
          className="select-none font-mono text-[13px] tabular-nums text-muted-foreground"
        >
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="gmh-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
    </div>
  );
}

/* ============================================================
   分段控件
   ============================================================ */

export type SegmentedOption<T extends string> = { value: T; label: string };

export type SegmentedProps<T extends string> = {
  label: string;
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  className?: string;
};

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasSelected = options.some((option) => option.value === value);

  const move = (direction: 1 | -1) => {
    const index = options.findIndex((option) => option.value === value);
    if (index < 0) return;

    const nextIndex = (index + direction + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;

    onChange(next.value);
    refs.current[nextIndex]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "Home":
        event.preventDefault();
        if (options[0]) {
          onChange(options[0].value);
          refs.current[0]?.focus();
        }
        break;
      case "End":
        event.preventDefault();
        if (options.length > 0) {
          const last = options.length - 1;
          const option = options[last];
          if (option) {
            onChange(option.value);
            refs.current[last]?.focus();
          }
        }
        break;
      default:
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-orientation="horizontal"
      onKeyDown={onKeyDown}
      className={cx(
        "inline-flex items-center gap-1 rounded-[10px] border border-border bg-surface-inset p-1",
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;

        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (!hasSelected && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cx(
              "inline-flex min-w-[44px] select-none items-center justify-center rounded-[6px] px-3 text-[13px] font-medium tabular-nums",
              TOUCH_TARGET,
              CONTROL_TRANSITION,
              FOCUS_RING,
              selected
                ? "bg-surface-raised text-foreground shadow-[var(--shadow-raised)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
   开关
   ============================================================ */

export type ToggleSwitchProps = {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
};

export function ToggleSwitch({
  id,
  label,
  checked,
  onChange,
  disabled = false,
  className,
}: ToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "inline-flex select-none items-center gap-3 rounded-lg px-1 text-left",
        TOUCH_TARGET,
        FOCUS_RING,
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border",
          CONTROL_TRANSITION,
          checked
            ? "border-transparent bg-accent"
            : "border-border bg-surface-inset",
        )}
      >
        <span
          className={cx(
            "mx-0.5 block h-5 w-5 rounded-full bg-surface-raised shadow-[var(--shadow-raised)]",
            "transition-transform duration-150 ease-out motion-reduce:transition-none",
            checked ? "translate-x-4" : "translate-x-0",
          )}
        />
      </span>
      <span className="select-none text-[13px] font-medium text-foreground">
        {label}
      </span>
    </button>
  );
}

/* ============================================================
   按钮
   ============================================================ */

export type ActionButtonVariant = "primary" | "secondary" | "ghost";

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary: "border border-transparent bg-accent text-accent-foreground hover:opacity-90",
  secondary:
    "border border-border bg-surface-raised text-foreground shadow-[var(--shadow-raised)] hover:border-border-strong",
  ghost:
    "border border-transparent bg-transparent text-muted-foreground hover:bg-surface-inset hover:text-foreground",
};

export type ActionButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  variant?: ActionButtonVariant;
  disabled?: boolean;
  type?: "button" | "submit";
  ariaPressed?: boolean;
  title?: string;
  className?: string;
};

export function ActionButton({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
  type = "button",
  ariaPressed,
  title,
  className,
}: ActionButtonProps) {
  const reduced = useReducedMotion();

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={ariaPressed}
      title={title}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-[10px] px-3.5 text-[13px] font-medium tabular-nums",
        TOUCH_TARGET,
        "transition-[color,background-color,border-color,box-shadow,opacity,transform] duration-150 ease-out",
        reduced ? "active:scale-100" : PRESS_FEEDBACK,
        FOCUS_RING,
        "disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ============================================================
   复制
   ============================================================ */

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 走降级路径 */
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function CopyIcon() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

export type CopyButtonProps = {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: ActionButtonVariant;
  disabled?: boolean;
  className?: string;
};

export function CopyButton({
  text,
  label = "复制",
  copiedLabel = "已复制",
  variant = "secondary",
  disabled = false,
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) {
        window.clearTimeout(resetTimer.current);
        resetTimer.current = null;
      }
    };
  }, []);

  const handleCopy = async () => {
    const ok = await copyText(text);
    if (!ok) return;

    setCopied(true);
    if (resetTimer.current !== null) {
      window.clearTimeout(resetTimer.current);
    }
    resetTimer.current = window.setTimeout(() => {
      setCopied(false);
      resetTimer.current = null;
    }, 1500);
  };

  return (
    <ActionButton
      variant={variant}
      onClick={handleCopy}
      disabled={disabled}
      className={cx("pl-3 pr-3.5", className)}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      <span>{copied ? copiedLabel : label}</span>
    </ActionButton>
  );
}
