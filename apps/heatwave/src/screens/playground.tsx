import { useRef, useState } from "react";
import { Heatwave } from "../heatwave/Heatwave";
import {
  BOOL_LABELS,
  CANVAS_PARAMS,
  CLASS_OPTIONS,
  DEFAULT_PLAY,
  LOOK_PARAMS,
  MOUSE_STRENGTH,
  PRESETS,
  SOURCES,
  isDefault,
  resolveProps,
  shuffle,
  toJsx,
  withPreset,
  withValue,
} from "../heatwave/params";
import {
  BackgroundField,
  Button,
  PaletteEditor,
  Segmented,
  Select,
  Slider,
  Switch,
} from "../ui/controls";
import type { HeatProps, PlayState, Theme } from "../heatwave/params";

export function Playground({
  state,
  onChange,
  theme,
  reduced,
}: {
  state: PlayState;
  onChange: (s: PlayState) => void;
  theme: Theme;
  reduced: boolean;
}) {
  const p = resolveProps(state, theme);
  const [mount, setMount] = useState(0);
  const [copyStatus, setCopyStatus] = useState("");
  const copyTimeout = useRef<number | null>(null);

  const set = <K extends keyof HeatProps>(k: K, v: HeatProps[K]) =>
    onChange(withValue(state, k, v, theme));

  const handleCopy = () => {
    if (copyTimeout.current) window.clearTimeout(copyTimeout.current);

    navigator.clipboard
      ?.writeText(toJsx(p))
      .then(() => {
        setCopyStatus("Copied");
      })
      .catch(() => {
        setCopyStatus("Copy failed");
      });

    copyTimeout.current = window.setTimeout(() => setCopyStatus(""), 1600);
  };

  const speedParam = LOOK_PARAMS.find((param) => param.key === "speed")!;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div className="flex flex-col gap-3 lg:sticky lg:top-4">
        <div
          role="img"
          aria-label="Heatwave preview"
          className="relative h-[56dvh] min-h-[320px] lg:h-[min(76dvh,780px)] overflow-hidden rounded-[14px] bg-stage shadow-[inset_0_0_0_1px_var(--border)] isolate"
        >
          <Heatwave
            key={mount}
            colors={p.colors}
            backgroundColor={p.backgroundColor}
            source={p.source}
            tilt={p.tilt}
            spacing={p.spacing}
            spread={p.spread}
            stretch={p.stretch}
            sharpness={p.sharpness}
            heat={p.heat}
            fill={p.fill}
            haze={p.haze}
            shimmer={p.shimmer}
            speed={p.speed}
            grain={p.grain}
            fade={p.fade}
            opacity={p.opacity}
            intro={p.intro}
            mouseInteraction={p.mouseInteraction}
            mouseStrength={p.mouseStrength}
            clickWave={p.clickWave}
            paused={p.paused}
            dpr={p.dpr || undefined}
            className={p.className}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!reduced && (
            <Button onClick={() => set("paused", !p.paused)}>
              {p.paused ? "Play" : "Pause"}
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                {p.paused ? (
                  <path d="M3.5 2.5l8 4.5-8 4.5v-9z" fill="currentColor" />
                ) : (
                  <path d="M3 2.5h2.5v9H3zM8.5 2.5H11v9H8.5z" fill="currentColor" />
                )}
              </svg>
            </Button>
          )}

          <Button onClick={handleCopy}>Copy JSX</Button>

          <Button onClick={() => onChange(shuffle(state, theme))}>Shuffle</Button>

          {!isDefault(state) && (
            <Button
              onClick={() => {
                onChange(DEFAULT_PLAY);
                setMount((m) => m + 1);
              }}
            >
              Reset
            </Button>
          )}

          <span aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
            {copyStatus}
          </span>
        </div>
      </div>

      <aside aria-label="Props" className="flex flex-col gap-6 pb-4">
        <section>
          <h2 className="text-[13px] font-medium text-muted-foreground mb-3">Look</h2>
          <div className="flex flex-col gap-4">
            <span id="preset-l" className="text-sm">
              Preset
            </span>
            <Segmented
              labelledBy="preset-l"
              options={PRESETS}
              columns={3}
              value={state.preset}
              onChange={(preset) => onChange(withPreset(preset, state))}
            />

            <PaletteEditor colors={p.colors} onChange={(colors) => set("colors", colors)} />

            <BackgroundField
              value={p.backgroundColor}
              onChange={(v) => set("backgroundColor", v)}
            />

            <span id="source-l" className="text-sm">
              Source
            </span>
            <Segmented
              labelledBy="source-l"
              options={SOURCES}
              columns={5}
              value={p.source}
              onChange={(source) => set("source", source)}
            />

            {LOOK_PARAMS.filter((param) => param.key !== "speed").map((param) => (
              <Slider
                key={param.key}
                id={`p-${param.key}`}
                label={param.label}
                min={param.min}
                max={param.max}
                step={param.step}
                value={p[param.key]}
                format={param.format}
                onChange={(v) => set(param.key, v)}
              />
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-[13px] font-medium text-muted-foreground mb-3">Motion</h2>
          <div className="flex flex-col gap-4">
            <Slider
              id="p-speed"
              label={speedParam.label}
              min={speedParam.min}
              max={speedParam.max}
              step={speedParam.step}
              value={p.speed}
              format={speedParam.format}
              onChange={(v) => set("speed", v)}
            />

            <Switch
              id="s-intro"
              label={BOOL_LABELS.intro}
              checked={p.intro}
              onChange={(v) => {
                set("intro", v);
                setMount((m) => m + 1);
              }}
            />

            {!reduced && (
              <Switch
                id="s-paused"
                label={BOOL_LABELS.paused}
                checked={p.paused}
                onChange={(v) => set("paused", v)}
              />
            )}
          </div>
        </section>

        <section>
          <h2 className="text-[13px] font-medium text-muted-foreground mb-3">Pointer</h2>
          <div className="flex flex-col gap-4">
            <Switch
              id="s-mouseInteraction"
              label={BOOL_LABELS.mouseInteraction}
              checked={p.mouseInteraction}
              onChange={(v) => set("mouseInteraction", v)}
            />

            <Slider
              id="p-mouseStrength"
              label={MOUSE_STRENGTH.label}
              min={MOUSE_STRENGTH.min}
              max={MOUSE_STRENGTH.max}
              step={MOUSE_STRENGTH.step}
              value={p.mouseStrength}
              format={MOUSE_STRENGTH.format}
              onChange={(v) => set("mouseStrength", v)}
              disabled={!p.mouseInteraction}
            />

            <Switch
              id="s-clickWave"
              label={BOOL_LABELS.clickWave}
              checked={p.clickWave}
              onChange={(v) => set("clickWave", v)}
              disabled={!p.mouseInteraction}
            />
          </div>
        </section>

        <section>
          <h2 className="text-[13px] font-medium text-muted-foreground mb-3">Canvas</h2>
          <div className="flex flex-col gap-4">
            {CANVAS_PARAMS.map((param) => (
              <Slider
                key={param.key}
                id={`p-${param.key}`}
                label={param.label}
                min={param.min}
                max={param.max}
                step={param.step}
                value={p[param.key]}
                format={param.format}
                onChange={(v) => set(param.key, v)}
              />
            ))}

            <Select
              id="class-name"
              label="Class name"
              options={CLASS_OPTIONS}
              value={p.className}
              onChange={(v) => set("className", v)}
            />
          </div>
        </section>
      </aside>
    </div>
  );
}
