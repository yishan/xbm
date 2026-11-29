import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { Mode } from "./state";

function decimalsFromStep(step: number): number {
  return step.toString().split(".")[1]?.length ?? 0;
}

export function formatValue(v: number, unit: string, step: number): string {
  const decimals = decimalsFromStep(step);
  const number = decimals > 0 ? v.toFixed(decimals) : v.toString();

  switch (unit) {
    case "x":
      return `${number}×`;
    case "%":
      return `${number}%`;
    case "ms":
      return `${number} ms`;
    case "px":
      return `${number} px`;
    default:
      return number;
  }
}

export function Slider(props: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
  disabled?: boolean;
}): ReactNode {
  const { id, label, value, min, max, step, unit, onChange, disabled = false } = props;

  return (
    <div className={`grid grid-cols-2 items-center gap-2 ${disabled ? "opacity-50" : ""}`}>
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <output
        htmlFor={id}
        className="font-mono text-sm tabular-nums text-foreground justify-self-end"
      >
        {unit === "curve"
          ? (value === -1 ? "Linear" : ["Standard", "Enter", "Exit", "Overshoot"][value] ?? "Linear")
          : formatValue(value, unit, step)}
      </output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="col-span-2 h-6 pointer-coarse:h-11 w-full cursor-pointer accent-[var(--brand)]"
      />
    </div>
  );
}

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: "mechanical", label: "Mechanical" },
  { value: "principled", label: "Principled" },
];

export function ModeToggle(props: {
  label: string;
  value: Mode;
  onChange: (m: Mode) => void;
}): ReactNode {
  const { label, value, onChange } = props;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % MODE_OPTIONS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + MODE_OPTIONS.length) % MODE_OPTIONS.length;
    } else {
      return;
    }

    e.preventDefault();
    const next = MODE_OPTIONS[nextIdx];
    refs.current[nextIdx]?.focus();
    onChange(next.value);
  }

  return (
    <div role="radiogroup" aria-label={label} className="rounded-full bg-surface-raised p-0.5 inline-flex">
      {MODE_OPTIONS.map((option, idx) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`h-7 px-3 text-xs font-medium rounded-full pointer-coarse:h-11 transition-colors duration-150 ease-out ${
              checked ? "bg-surface-inset text-foreground" : "text-muted-foreground"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function IconButton(props: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}): ReactNode {
  const { label, onClick, children, disabled = false } = props;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 size-8 pointer-coarse:size-11 inline-grid place-items-center rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-raised transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.96]"
    >
      {children}
    </button>
  );
}

export function ReplayIcon(): ReactNode {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="size-4"
      aria-hidden="true"
    >
      <path
        d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 3.5V7H6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
