import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { SakugaElement } from "@/sakuga/element";
import {
  HIDE_DEMO_CHROME,
  applyLook,
  loadControls,
  patchShadow,
  setSpeed,
  stopFx,
} from "@/sakuga/fx";
import type { ControlName } from "@/sakuga/fx";
import { ACCENTS, ACCENT_LABELS, DEFAULT_LOOK, RANGES, fmt, fmtSfx } from "@/sakuga/params";
import type { Accent, Look, Palette, Speed } from "@/sakuga/params";
import { Button, Segmented, Slider, Switch, useReducedMotionPref } from "@/ui/controls";

const STAGE_CONTROLS: ControlName[] = [
  "button",
  "toggle",
  "slider",
  "dial",
  "hold-button",
  "star-rating",
  "copy",
  "segmented",
];

const ACCENT_ORDER = Object.keys(ACCENTS) as Accent[];

const PALETTE_OPTIONS: readonly { id: Palette; label: string }[] = [
  { id: "paper", label: "Paper" },
  { id: "ink", label: "Ink" },
];

const SPEED_OPTIONS: readonly { id: string; label: string }[] = [
  { id: "1", label: "1×" },
  { id: "0.5", label: "0.5×" },
  { id: "0.25", label: "0.25×" },
];

function readSpeed(raw: string): Speed {
  if (raw === "0.5") return 0.5;
  if (raw === "0.25") return 0.25;
  return 1;
}

function isDefaultLook(look: Look): boolean {
  return (
    look.fx === DEFAULT_LOOK.fx &&
    look.spring === DEFAULT_LOOK.spring &&
    look.sfx === DEFAULT_LOOK.sfx &&
    look.twos === DEFAULT_LOOK.twos &&
    look.palette === DEFAULT_LOOK.palette &&
    look.accent === DEFAULT_LOOK.accent &&
    look.speed === DEFAULT_LOOK.speed
  );
}

const CELL =
  "relative min-w-0 rounded-[10px] bg-surface px-3 pb-4 pt-9 min-h-[220px] flex items-center justify-center";

const CELL_LABEL = "absolute left-3 top-3 text-xs font-medium text-muted-foreground";

export function DeckScreen({
  look,
  onLook,
  dark,
  shareUrl,
}: {
  look: Look;
  onLook: (next: Look) => void;
  dark: boolean;
  shareUrl: string;
}) {
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const reducedMotion = useReducedMotionPref();

  const [dialEl, setDialEl] = useState<HTMLElement | null>(null);
  const [holdEl, setHoldEl] = useState<HTMLElement | null>(null);
  const accentRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;

    loadControls(STAGE_CONTROLS).then(
      () => {
        if (alive) setReady(true);
      },
      () => {
        // Vendor import failed: leave the cells empty.
      },
    );

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyLook(look, dark);
    setSpeed(look.speed);
  }, [ready, look, dark]);

  useEffect(() => {
    if (!dialEl) return;
    const dialCss = HIDE_DEMO_CHROME.dial;
    if (dialCss) patchShadow(dialEl, dialCss, "chrome");
  }, [dialEl]);

  useEffect(() => {
    if (!holdEl) return;
    const holdCss = HIDE_DEMO_CHROME["hold-button"];
    if (holdCss) patchShadow(holdEl, holdCss, "chrome");
  }, [holdEl]);

  useEffect(() => {
    return () => {
      stopFx();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleCopyLink = () => {
    const pending = navigator.clipboard?.writeText(shareUrl);
    if (pending) pending.catch(() => {});

    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopied(false);
    }, 1500);
  };

  const handleAccentKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const current = ACCENT_ORDER.indexOf(look.accent);
    let next = -1;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next = (current + 1) % ACCENT_ORDER.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = (current - 1 + ACCENT_ORDER.length) % ACCENT_ORDER.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = ACCENT_ORDER.length - 1;
    }

    if (next < 0) return;

    event.preventDefault();
    onLook({ ...look, accent: ACCENT_ORDER[next] });
    accentRefs.current[next]?.focus();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <section
        aria-label="Stage"
        className="rounded-[14px] border border-border bg-stage p-3 grid grid-cols-1 md:grid-cols-2 gap-3"
      >
        <div className={CELL}>
          <span className={CELL_LABEL}>Button</span>
          {ready && <SakugaElement tag="sakuga-button" text="Ship it" />}
        </div>

        <div className={`${CELL} min-h-[240px]`}>
          <span className={CELL_LABEL}>Toggle</span>
          {ready && <SakugaElement tag="sakuga-toggle" attrs={{ label: "Notifications" }} />}
        </div>

        <div className={CELL}>
          <span className={CELL_LABEL}>Slider</span>
          {ready && (
            <SakugaElement tag="sakuga-slider" attrs={{ label: "Volume", value: "30" }} />
          )}
        </div>

        <div className={CELL}>
          <span className={CELL_LABEL}>Dial</span>
          {ready && (
            <SakugaElement tag="sakuga-dial" attrs={{ value: "0.4" }} elRef={setDialEl} />
          )}
        </div>

        <div className={CELL}>
          <span className={CELL_LABEL}>Hold</span>
          {ready && (
            <SakugaElement
              tag="sakuga-hold-button"
              attrs={{ label: "Hold to deploy", "done-label": "Deployed" }}
              elRef={setHoldEl}
            />
          )}
        </div>

        <div className={CELL}>
          <span className={CELL_LABEL}>Stars</span>
          {ready && <SakugaElement tag="sakuga-star-rating" attrs={{ value: "0" }} />}
        </div>

        <div className={CELL}>
          <span className={CELL_LABEL}>Copy</span>
          {ready && (
            <SakugaElement tag="sakuga-copy" attrs={{ value: "finktheartist/sakuga-vfx" }} />
          )}
        </div>

        <div className={CELL}>
          <span className={CELL_LABEL}>Segmented</span>
          {ready && (
            <SakugaElement
              tag="sakuga-segmented"
              attrs={{ options: "All,FX,Genga,UI", value: "All" }}
            />
          )}
        </div>
      </section>

      <aside
        aria-label="Deck"
        className="rounded-[10px] border border-border bg-surface p-4 flex flex-col gap-5 lg:sticky lg:top-4"
      >
        <Slider
          id="fx"
          label="Intensity"
          min={RANGES.fx.min}
          max={RANGES.fx.max}
          step={RANGES.fx.step}
          value={look.fx}
          format={fmt}
          onChange={(v) => onLook({ ...look, fx: v })}
        />

        <Slider
          id="spring"
          label="Spring"
          min={RANGES.spring.min}
          max={RANGES.spring.max}
          step={RANGES.spring.step}
          value={look.spring}
          format={fmt}
          onChange={(v) => onLook({ ...look, spring: v })}
        />

        <Slider
          id="sfx"
          label="SFX"
          min={RANGES.sfx.min}
          max={RANGES.sfx.max}
          step={RANGES.sfx.step}
          value={look.sfx}
          format={fmtSfx}
          onChange={(v) => onLook({ ...look, sfx: v })}
        />

        <Switch
          id="twos"
          label="On twos"
          checked={look.twos}
          onChange={(v) => onLook({ ...look, twos: v })}
        />

        <div className="flex flex-col gap-1.5">
          <span id="deck-palette-label" className="text-sm">
            Palette
          </span>
          <Segmented
            labelledBy="deck-palette-label"
            options={PALETTE_OPTIONS}
            value={look.palette}
            onChange={(v) => onLook({ ...look, palette: v })}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm">Accent</span>
          <div
            role="radiogroup"
            aria-label="Accent"
            className="flex gap-2"
            onKeyDown={handleAccentKeyDown}
          >
            {ACCENT_ORDER.map((accent, index) => {
              const checked = look.accent === accent;

              return (
                <button
                  key={accent}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  aria-label={ACCENT_LABELS[accent]}
                  tabIndex={checked ? 0 : -1}
                  ref={(el) => {
                    accentRefs.current[index] = el;
                  }}
                  style={{ backgroundColor: ACCENTS[accent] }}
                  className={`size-8 pointer-coarse:size-11 shrink-0 rounded-[8px] cursor-pointer ${
                    checked ? "ring-2 ring-ring ring-offset-2 ring-offset-surface" : ""
                  }`}
                  onClick={() => onLook({ ...look, accent })}
                />
              );
            })}
          </div>
        </div>

        {!reducedMotion && (
          <div className="flex flex-col gap-1.5">
            <span id="deck-speed-label" className="text-sm">
              Speed
            </span>
            <Segmented
              labelledBy="deck-speed-label"
              options={SPEED_OPTIONS}
              value={String(look.speed)}
              onChange={(v) => onLook({ ...look, speed: readSpeed(v) })}
            />
          </div>
        )}

        <Button className="w-full justify-center border border-border" onClick={handleCopyLink}>
          <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
        </Button>

        <Button
          className="w-full justify-center border border-border"
          disabled={isDefaultLook(look)}
          onClick={() => onLook(DEFAULT_LOOK)}
        >
          Reset
        </Button>
      </aside>
    </div>
  );
}
