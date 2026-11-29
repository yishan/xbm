import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Principle } from "./guidance";
import type { Mode } from "./state";
import { STAGES } from "./stages";
import { Slider, ModeToggle, IconButton, ReplayIcon } from "./controls";
import { paramDefaults } from "./guidance";

export function PrincipleCard(props: {
  p: Principle;
  values: Record<string, number>;
  mode: Mode;
  speed: number;
  reduced: boolean;
  replayAll: number;
  onValue: (key: string, v: number) => void;
  onMode: (m: Mode) => void;
  onReset: () => void;
}): ReactNode {
  const {
    p,
    values,
    mode,
    speed,
    reduced,
    replayAll,
    onValue,
    onMode,
    onReset,
  } = props;

  const [localReplay, setLocalReplay] = useState(0);
  const [debouncedValues, setDebouncedValues] = useState(values);
  const timerRef = useRef<number | undefined>(undefined);
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }

    timerRef.current = window.setTimeout(() => {
      setDebouncedValues(values);
      setLocalReplay((c) => c + 1);
    }, 250);

    return () => {
      window.clearTimeout(timerRef.current);
    };
  }, [JSON.stringify(values)]);

  const defaults = paramDefaults(p);
  const differs = p.params.some((param) => values[param.key] !== defaults[param.key]);

  const Stage = STAGES[p.id];

  return (
    <article aria-labelledby={`p-${p.id}`} className="rounded-2xl bg-surface p-3 flex flex-col gap-3">
      <header className="flex items-center gap-2">
        <h3 id={`p-${p.id}`} className="flex items-baseline gap-1.5 me-auto">
          <span className="font-mono tabular-nums text-muted-foreground">
            {String(p.n).padStart(2, "0")}
          </span>
          <span className="text-sm font-medium">{p.name}</span>
        </h3>
        <ModeToggle label={`${p.name} mode`} value={mode} onChange={onMode} />
        <IconButton label={`Replay ${p.name}`} onClick={() => setLocalReplay((c) => c + 1)}>
          <ReplayIcon />
        </IconButton>
      </header>

      <Stage
        values={debouncedValues}
        mode={mode}
        replay={replayAll + localReplay}
        speed={speed}
        reduced={reduced}
      />

      <blockquote className="text-sm text-muted-foreground text-pretty">
        “{p.quote}”
      </blockquote>

      <div className="flex flex-col gap-3">
        {p.params.map((param) => {
          const unit = param.key === "curve" ? "curve" : param.unit;
          return (
            <Slider
              key={param.key}
              id={`${p.id}-${param.key}`}
              label={param.label}
              value={values[param.key]}
              min={param.min}
              max={param.max}
              step={param.step}
              unit={unit}
              onChange={(v) => onValue(param.key, v)}
              disabled={mode === "mechanical"}
            />
          );
        })}
      </div>

      {differs && (
        <footer className="flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-muted-foreground hover:text-foreground h-7 pointer-coarse:h-11 px-2"
          >
            Reset
          </button>
        </footer>
      )}
    </article>
  );
}
