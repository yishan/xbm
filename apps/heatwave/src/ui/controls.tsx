import { useCallback, useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, KeyboardEvent as ReactKeyboardEvent } from "react";

export function useReducedMotionPref(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event: MediaQueryListEvent) => setReduced(event.matches);

    setReduced(mql.matches);
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  return reduced;
}

export function useTheme(): { theme: "light" | "dark"; toggle: () => void } {
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      ? "dark"
      : "light"
  );

  const toggle = useCallback(() => {
    const root = document.documentElement;
    const next = root.classList.contains("dark") ? "light" : "dark";

    const style = document.createElement("style");
    style.textContent = "*{transition:none!important}";
    document.head.appendChild(style);

    root.classList.toggle("dark", next === "dark");

    try {
      localStorage.setItem("heatwave-theme", next);
    } catch {}

    setTheme(next);

    requestAnimationFrame(() => {
      style.remove();
    });
  }, []);

  return { theme, toggle };
}

export function Slider({
  id,
  label,
  min,
  max,
  step,
  value,
  format,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className={`text-sm${disabled ? " text-muted-foreground" : ""}`}>
          {label}
        </label>
        <output htmlFor={id} className="text-sm tabular-nums text-muted-foreground">
          {format(value)}
        </output>
      </div>
      <input
        type="range"
        id={id}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={format(value)}
        className="w-full h-6 pointer-coarse:h-11 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  labelledBy,
  options,
  value,
  onChange,
  columns,
}: {
  label?: string;
  labelledBy?: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  columns?: number;
}) {
  const currentIndex = options.findIndex((option) => option.id === value);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let nextIndex = -1;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + options.length) % options.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = options.length - 1;
    }

    if (nextIndex >= 0) {
      event.preventDefault();
      onChange(options[nextIndex].id);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      className="grid w-full rounded-[8px] bg-surface p-0.5"
      style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      onKeyDown={handleKeyDown}
    >
      {options.map((option, index) => {
        const checked = option.id === value;

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            className={`h-8 pointer-coarse:min-h-11 rounded-[6px] px-2 text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
              checked
                ? "bg-surface-inset text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  id,
  label,
  checked,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-8 pointer-coarse:min-h-11">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        disabled={disabled}
        className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-150 ease-out before:absolute before:-inset-2.5 before:content-[''] disabled:opacity-50 disabled:cursor-not-allowed ${
          checked ? "bg-brand" : "bg-surface-raised"
        }`}
        onClick={() => onChange(!checked)}
      >
        <span
          className={`size-5 rounded-full bg-surface-inset transition-transform duration-150 ease-out ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

export function Select({
  id,
  label,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <select
        id={id}
        className="h-9 pointer-coarse:h-11 w-full rounded-[8px] bg-surface px-2.5 text-base md:text-sm font-mono cursor-pointer"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Button({
  variant = "default",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "brand" }) {
  return (
    <button
      type={props.type ?? "button"}
      className={`inline-flex h-9 pointer-coarse:min-h-11 items-center gap-2 rounded-[8px] px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:opacity-50 ${
        variant === "brand"
          ? "bg-brand text-brand-foreground hover:opacity-90"
          : "bg-surface hover:bg-surface-raised"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`inline-flex size-9 pointer-coarse:size-11 items-center justify-center rounded-[8px] hover:bg-surface ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function toHex6(c: string): string {
  const s = c.trim().toLowerCase();

  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) {
    if (s.length === 4) {
      return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
    }
    return s;
  }

  return "#000000";
}

export function PaletteEditor({
  colors,
  onChange,
}: {
  colors: string[];
  onChange: (colors: string[]) => void;
}) {
  const handleColorChange = (index: number, value: string) => {
    const next = [...colors];
    next[index] = toHex6(value);
    onChange(next);
  };

  const removeColor = () => {
    onChange(colors.slice(0, -1));
  };

  const addColor = () => {
    onChange([...colors, colors[colors.length - 1] ?? "#000000"]);
  };

  return (
    <fieldset className="border-0 p-0 m-0">
      <legend className="text-sm mb-1.5">Colors</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        {colors.map((color, index) => (
          <div key={index} className="relative">
            <input
              type="color"
              value={toHex6(color)}
              aria-label={`Color ${index + 1}`}
              className="block size-8 pointer-coarse:size-11 rounded-[6px] shadow-[inset_0_0_0_1px_var(--border)] cursor-pointer"
              onChange={(event) => handleColorChange(index, event.target.value)}
            />
          </div>
        ))}
        <IconButton
          label="Remove color"
          className="size-8 pointer-coarse:size-11"
          onClick={removeColor}
          disabled={colors.length <= 1}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </IconButton>
        <IconButton
          label="Add color"
          className="size-8 pointer-coarse:size-11"
          onClick={addColor}
          disabled={colors.length >= 8}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </IconButton>
      </div>
    </fieldset>
  );
}

export function BackgroundField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const transparent = value === "transparent";
  const [lastHex, setLastHex] = useState("#0d0a08");

  const handleToggle = () => {
    if (transparent) {
      onChange(lastHex);
    } else {
      setLastHex(toHex6(value));
      onChange("transparent");
    }
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor="bg-color" className="text-sm">
        Background
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          id="bg-color"
          value={transparent ? lastHex : toHex6(value)}
          disabled={transparent}
          className="size-8 pointer-coarse:size-11 rounded-[6px] disabled:opacity-40 shadow-[inset_0_0_0_1px_var(--border)] cursor-pointer"
          onChange={(event) => {
            const hex = toHex6(event.target.value);
            setLastHex(hex);
            onChange(hex);
          }}
        />
        <button
          type="button"
          aria-pressed={transparent}
          className={`h-8 pointer-coarse:min-h-11 rounded-[6px] px-2.5 text-sm ${
            transparent ? "bg-surface-raised text-foreground" : "bg-surface text-muted-foreground"
          }`}
          onClick={handleToggle}
        >
          None
        </button>
      </div>
    </div>
  );
}
