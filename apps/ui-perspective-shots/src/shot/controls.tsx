import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
} from "react";
import type { Param } from "./params";

export function useReducedMotionPref(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState<boolean>(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia(query);
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return reduced;
}

export function useTheme(): { dark: boolean; toggle: () => void } {
  const [dark, setDark] = useState<boolean>(() =>
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark"),
  );

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ui-perspective-shots-theme", next ? "dark" : "light");
    setDark(next);
  };

  return { dark, toggle };
}

export function Slider({
  param,
  value,
  onChange,
}: {
  param: Param;
  value: number;
  onChange: (v: number) => void;
}) {
  const id = `p-${param.key}`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm">
          {param.label}
        </label>
        <output
          htmlFor={id}
          className="text-sm tabular-nums text-muted-foreground"
        >
          {param.format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={param.min}
        max={param.max}
        step={param.step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={param.format(value)}
        className="w-full h-6 pointer-coarse:h-11 cursor-pointer"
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
}: {
  label: string;
  labelledBy?: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const move = (index: number, dir: 1 | -1) => {
    const nextIndex = (index + dir + options.length) % options.length;
    onChange(options[nextIndex].id);
    refs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className="flex w-full rounded-[8px] bg-surface p-0.5"
    >
      {options.map((option, index) => {
        const checked = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.id)}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (
                event.key === "ArrowLeft" ||
                event.key === "ArrowUp"
              ) {
                event.preventDefault();
                move(index, -1);
              }
            }}
            className={`rounded-[6px] px-3 h-8 pointer-coarse:min-h-11 text-sm transition-colors duration-150 ease-out flex-1 whitespace-nowrap ${
              checked
                ? "bg-surface-inset text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Button({
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`h-9 pointer-coarse:min-h-11 rounded-[8px] px-3.5 text-sm font-medium bg-surface hover:bg-surface-raised transition-colors duration-150 ease-out inline-flex items-center gap-2 active:scale-[0.97] active:transition-transform active:duration-150 active:ease-out ${className}`}
      {...props}
    />
  );
}
