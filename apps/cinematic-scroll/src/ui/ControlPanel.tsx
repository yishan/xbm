import { useId } from "react";
import type { CSSProperties } from "react";
import type { Config, PaletteId } from "../config";
import { PALETTES } from "../config";

const PALETTE_IDS: PaletteId[] = ["gold", "cobalt", "emerald", "silver"];

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  digits: number;
  unit?: string;
  onChange: (v: number) => void;
}

function Slider({ label, value, min, max, step, digits, unit, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        <span className="field-value">
          {value.toFixed(digits)}
          {unit ?? ""}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="timeline"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        aria-valuetext={`${value.toFixed(digits)}${unit ?? ""}`}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
    </div>
  );
}

interface ControlPanelProps {
  config: Config;
  onChange: (patch: Partial<Config>) => void;
  onShare: () => void;
  onCopyConfig: () => void;
  onReset: () => void;
  copied: "share" | "config" | null;
  failed: "share" | "config" | null;
  entering: boolean;
  notice: string;
}

export function ControlPanel({
  config,
  onChange,
  onShare,
  onCopyConfig,
  onReset,
  copied,
  failed,
  entering,
  notice,
}: ControlPanelProps) {
  return (
    <section
      id="control-panel"
      className={entering ? "panel panel-enter" : "panel"}
      aria-label="参数调节"
    >
      <div className="panel-group">
        <Slider
          label="光纤密度"
          value={config.density}
          min={0.25}
          max={2}
          step={0.05}
          digits={2}
          onChange={(v) => onChange({ density: v })}
        />
        <Slider
          label="辉光"
          value={config.bloom}
          min={0}
          max={2}
          step={0.05}
          digits={2}
          onChange={(v) => onChange({ bloom: v })}
        />
        <Slider
          label="曝光"
          value={config.exposure}
          min={0.4}
          max={2}
          step={0.05}
          digits={2}
          onChange={(v) => onChange({ exposure: v })}
        />
        <Slider
          label="滚动阻尼"
          value={config.damping}
          min={0}
          max={600}
          step={10}
          digits={0}
          unit=" ms"
          onChange={(v) => onChange({ damping: v })}
        />
      </div>

      <div className="panel-group">
        <span id="palette-label" className="panel-title">
          配色
        </span>
        <div className="palette-grid" role="group" aria-labelledby="palette-label">
          {PALETTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="palette-btn"
              aria-pressed={config.palette === id}
              onClick={() => onChange({ palette: id })}
            >
              <span className="swatch" style={{ backgroundColor: PALETTES[id].main }} aria-hidden="true" />
              <span>{PALETTES[id].label}</span>
              {config.palette === id && (
                <svg className="pal-check" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" fill="none">
                  <path
                    d="M2.5 6.4 5 8.9l4.5-5.4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-actions">
        <button type="button" className="btn" onClick={onShare}>
          {copied === "share" ? (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none">
              <path
                d="M4.5 12.5 9.5 17.5 19.5 6.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : failed === "share" ? (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none">
              <path
                d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none">
              <path
                d="M10.5 13.5a4.2 4.2 0 0 0 6 0l2.4-2.4a4.2 4.2 0 0 0-6-6l-1.4 1.4"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M13.5 10.5a4.2 4.2 0 0 0-6 0L5.1 12.9a4.2 4.2 0 0 0 6 6l1.4-1.4"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          )}
          <span className="btn-label">
            <span className="btn-label-ghost" aria-hidden="true">
              分享链接
            </span>
            <span>{copied === "share" ? "已复制" : failed === "share" ? "复制失败" : "分享链接"}</span>
          </span>
        </button>

        <button type="button" className="btn" onClick={onCopyConfig}>
          {copied === "config" ? (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none">
              <path
                d="M4.5 12.5 9.5 17.5 19.5 6.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : failed === "config" ? (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none">
              <path
                d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none">
              <rect
                x="9"
                y="9"
                width="11"
                height="11"
                rx="2"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M15 6.5V5.8A1.8 1.8 0 0 0 13.2 4H5.8A1.8 1.8 0 0 0 4 5.8v7.4A1.8 1.8 0 0 0 5.8 15h.7"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          )}
          <span className="btn-label">
            <span className="btn-label-ghost" aria-hidden="true">
              复制配置
            </span>
            <span>{copied === "config" ? "已复制" : failed === "config" ? "复制失败" : "复制配置"}</span>
          </span>
        </button>

        <button type="button" className="btn" onClick={onReset}>
          <span>重置</span>
        </button>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {notice}
      </p>
    </section>
  );
}
