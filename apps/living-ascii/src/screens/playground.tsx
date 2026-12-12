import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ChangeEvent,
  DragEvent as ReactDragEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from "react";

import {
  IconButton,
  Button,
  Slider,
  Segmented,
  Switch,
} from "@/ui/controls";

import {
  DEFAULTS,
  LABELS,
  RANGES,
  PRESETS,
  SAMPLES,
  applyPreset,
  clampParams,
  format,
  matchPreset,
  type Params,
  type SampleId,
  type Mode,
  type PresetId,
} from "@/living/params";

import { LivingEngine, hasWebGL2 } from "@/living/engine";
import { makeSample } from "@/living/samples";

type ImageChoice = SampleId | "upload";
type UploadSource = { img: HTMLImageElement; name: string };

const MODE_OPTIONS: readonly { id: Mode; label: string }[] = [
  { id: "ascii", label: "ASCII" },
  { id: "flow", label: "Strands" },
];

function PresetPicker({
  value,
  onSelect,
}: {
  value: PresetId | null;
  onSelect: (id: PresetId) => void;
}) {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const currentIndex = value ? PRESETS.findIndex((p) => p.id === value) : -1;

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let nextIndex = -1;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % PRESETS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + PRESETS.length) % PRESETS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = PRESETS.length - 1;
    }

    if (nextIndex >= 0) {
      event.preventDefault();
      onSelect(PRESETS[nextIndex].id);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Preset"
      className="grid w-full grid-cols-3 gap-0.5 rounded-[8px] bg-surface p-0.5"
      onKeyDown={handleKeyDown}
    >
      {PRESETS.map((preset, index) => {
        const checked = preset.id === value;
        const tabIndex = checked || (!value && index === 0) ? 0 : -1;

        return (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={tabIndex}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            className={`h-8 pointer-coarse:min-h-11 rounded-[6px] px-2 text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
              checked
                ? "bg-surface-inset text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => onSelect(preset.id)}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}

export function Playground({
  params,
  sample,
  onChange,
  onSampleChange,
  theme,
  reduced,
}: {
  params: Params;
  sample: SampleId;
  onChange: (p: Params) => void;
  onSampleChange: (id: SampleId) => void;
  theme: "light" | "dark";
  reduced: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<LivingEngine | null>(null);
  const renderedSampleRef = useRef<SampleId>(sample);

  const [engineReady, setEngineReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [uploadSource, setUploadSource] = useState<UploadSource | null>(null);
  const [imageChoice, setImageChoice] = useState<ImageChoice>(sample);
  const [dragOver, setDragOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const copyTimeoutRef = useRef<number | null>(null);
  const playingRef = useRef(playing);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  const update = useCallback(
    (patch: Partial<Params>) => {
      onChange(clampParams({ ...params, ...patch }));
    },
    [onChange, params],
  );

  const isDefault = useMemo(() => {
    return (
      params.mode === DEFAULTS.mode &&
      params.density === DEFAULTS.density &&
      params.wind === DEFAULTS.wind &&
      params.amp === DEFAULTS.amp &&
      params.drift === DEFAULTS.drift &&
      params.lean === DEFAULTS.lean &&
      params.light === DEFAULTS.light &&
      params.glyph === DEFAULTS.glyph &&
      params.weight === DEFAULTS.weight &&
      params.loop === DEFAULTS.loop
    );
  }, [params]);

  const imageOptions = useMemo(() => {
    const options = SAMPLES.map((sampleItem) => ({
      id: sampleItem.id as ImageChoice,
      label: sampleItem.label,
    }));

    if (uploadSource) {
      options.push({ id: "upload" as ImageChoice, label: "Yours" });
    }

    return options;
  }, [uploadSource]);

  const handleImageFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setAnnouncement("Couldn't read that image");
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setAnnouncement("Couldn't read that image");
      return;
    }

    const url = URL.createObjectURL(file);

    try {
      const img = new Image();
      img.src = url;
      await img.decode();

      const engine = engineRef.current;
      if (!engine) {
        setAnnouncement("Couldn't read that image");
        return;
      }

      engine.setSource(img);
      setUploadSource({ img, name: file.name });
      setImageChoice("upload");
      setAnnouncement("Image loaded");
    } catch {
      setAnnouncement("Couldn't read that image");
    } finally {
      URL.revokeObjectURL(url);
    }
  }, []);

  const handleImageChoice = useCallback(
    (choice: ImageChoice) => {
      if (choice === "upload") {
        if (!uploadSource) return;
        setImageChoice("upload");
        engineRef.current?.setSource(uploadSource.img);
        setAnnouncement("Image loaded");
      } else {
        setImageChoice(choice);
        onSampleChange(choice);
        renderedSampleRef.current = choice;
        engineRef.current?.setSource(makeSample(choice));
        setAnnouncement("Image loaded");
      }
    },
    [onSampleChange, uploadSource],
  );

  const handleDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragOver(false);

      const file = event.dataTransfer.files?.[0];
      if (!file) {
        setAnnouncement("Couldn't read that image");
        return;
      }
      void handleImageFile(file);
    },
    [handleImageFile],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) void handleImageFile(file);
      event.target.value = "";
    },
    [handleImageFile],
  );

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleSavePng = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;

    const blob = await engine.snapshot();
    if (!blob) {
      setAnnouncement("Couldn't read that image");
      return;
    }

    const filename = imageChoice === "upload" ? "yours" : imageChoice;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `living-ascii-${filename}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setAnnouncement("PNG saved");
  }, [imageChoice]);

  const handleCopyLink = useCallback(() => {
    void navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setAnnouncement("Link copied");

    if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = window.setTimeout(() => setCopied(false), 1500);
  }, []);

  const handleReset = useCallback(() => {
    onChange({ ...DEFAULTS });
  }, [onChange]);

  const handleAutoWind = useCallback(
    (auto: boolean) => {
      if (auto) update({ wind: null });
      else update({ wind: 90 });
    },
    [update],
  );

  const handlePreset = useCallback(
    (id: PresetId) => {
      onChange(clampParams(applyPreset(params, id)));
    },
    [onChange, params],
  );

  useEffect(() => {
    if (!hasWebGL2()) {
      setWebglUnavailable(true);
      return;
    }

    let created: LivingEngine | null = null;

    try {
      const canvas = canvasRef.current;
      if (!canvas) return;

      created = new LivingEngine(canvas);
      engineRef.current = created;
      if (created.isSoftware) {
        setPlaying(false);
        playingRef.current = false;
      }
      created.setReduced(reduced);
      created.setSettings({ ...params, paper: theme === "light" });
      const stage = stageRef.current;
      if (stage) created.setSize(stage.clientWidth, stage.clientHeight);
      created.setSource(makeSample(sample));
      created.start();
      setEngineReady(true);
    } catch {
      setWebglUnavailable(true);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!engineReady) return;
    const engine = engineRef.current;
    const stage = stageRef.current;
    if (!engine || !stage) return;

    const applySize = () => {
      const rect = stage.getBoundingClientRect();
      engine.setSize(rect.width, rect.height);
    };

    applySize();

    let timeout = 0;
    const debounced = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(applySize, 120);
    };

    const observer = new ResizeObserver(debounced);
    observer.observe(stage);

    return () => {
      window.clearTimeout(timeout);
      observer.disconnect();
    };
  }, [engineReady]);

  useEffect(() => {
    if (!engineReady) return;
    engineRef.current?.setSettings({ ...params, paper: theme === "light" });
  }, [engineReady, params, theme]);

  useEffect(() => {
    if (!engineReady) return;
    const engine = engineRef.current;
    if (!engine) return;
    engine.setReduced(reduced);
    engine.start();
  }, [engineReady, reduced]);

  useEffect(() => {
    if (!engineReady) return;
    const engine = engineRef.current;
    if (!engine) return;

    if (playing) engine.play();
    else engine.pause();
    engine.start();
  }, [engineReady, playing]);

  useEffect(() => {
    if (!engineReady || sample === renderedSampleRef.current) return;

    const engine = engineRef.current;
    if (!engine) return;

    renderedSampleRef.current = sample;
    setImageChoice(sample);
    engine.setSource(makeSample(sample));
    setAnnouncement("Image loaded");
  }, [engineReady, sample]);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleImageFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleImageFile]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;

      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        !target ||
        target.closest(
          'input, textarea, select, button, a, [role="radio"], [role="switch"], [role="tab"]',
        )
      ) {
        return;
      }

      if (event.key === "m" || event.key === "M") {
        const nextMode: Mode = params.mode === "ascii" ? "flow" : "ascii";
        onChange(clampParams({ ...params, mode: nextMode }));
      } else if (event.key === " " && !reduced) {
        event.preventDefault();
        const next = !playingRef.current;
        playingRef.current = next;
        setPlaying(next);
        setAnnouncement(next ? "Playing" : "Paused");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onChange, params, reduced]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) window.clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const windSliderValue = params.wind ?? 90;

  return (
    <div className="grid md:grid-cols-[minmax(0,1fr)_320px] md:h-[calc(100dvh-4rem)]">
      <div
        ref={stageRef}
        className={`relative bg-stage overflow-hidden h-[62svh] md:h-full ${
          dragOver ? "outline-2 -outline-offset-2 outline-brand" : ""
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {webglUnavailable ? (
          <div className="flex h-full items-center justify-center px-4 text-sm text-muted-foreground">
            此设备不支持 WebGL2
          </div>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              className={`absolute inset-0 size-full select-none ${
                params.mode === "ascii" ? "pixelated" : ""
              }`}
              role="img"
              aria-label="Living ASCII preview"
            />
            <div className="absolute right-3 top-3 flex gap-1 rounded-[10px] bg-background p-1">
              {!reduced && (
                <IconButton
                  label={playing ? "Pause" : "Play"}
                  className="md:size-10"
                  onClick={() => {
                    const next = !playing;
                    setPlaying(next);
                    setAnnouncement(next ? "Playing" : "Paused");
                  }}
                >
                  {playing ? (
                    <svg
                      className="w-[18px] h-[18px]"
                      viewBox="0 0 18 18"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="4" y="3" width="3.5" height="12" rx="0.5" />
                      <rect x="10.5" y="3" width="3.5" height="12" rx="0.5" />
                    </svg>
                  ) : (
                    <svg
                      className="w-[18px] h-[18px]"
                      viewBox="0 0 18 18"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M6 3.5v11l8-5.5z" />
                    </svg>
                  )}
                </IconButton>
              )}

              <IconButton label="Upload image" className="md:size-10" onClick={handleUploadClick}>
                <svg
                  className="w-[18px] h-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 15V3m0 0-4 4m4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
                </svg>
              </IconButton>

              <IconButton
                label="Save PNG"
                className="md:size-10"
                onClick={() => void handleSavePng()}
              >
                <svg
                  className="w-[18px] h-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v12m0 0-4-4m4 4 4-4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
                </svg>
              </IconButton>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={handleFileInputChange}
            />
          </>
        )}
      </div>

      <aside
        aria-label="Controls"
        className="md:overflow-y-auto md:border-l border-border bg-background px-4 py-4 md:px-5 flex flex-col gap-6"
      >
        <section aria-labelledby="image-heading" className="flex flex-col gap-3">
          <h2
            id="image-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground"
          >
            Image
          </h2>
          <Segmented
            label="Image"
            options={imageOptions}
            value={imageChoice}
            onChange={handleImageChoice}
            columns={imageOptions.length}
          />
        </section>

        <section aria-labelledby="look-heading" className="flex flex-col gap-3">
          <h2
            id="look-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground"
          >
            Look
          </h2>
          <div className="flex flex-col gap-4">
            <PresetPicker
              value={matchPreset(params)}
              onSelect={handlePreset}
            />

            <Segmented
              label="Mode"
              options={MODE_OPTIONS}
              value={params.mode}
              onChange={(mode) => update({ mode })}
            />

            <Slider
              id="la-glyph"
              label={LABELS.glyph}
              min={RANGES.glyph.min}
              max={RANGES.glyph.max}
              step={RANGES.glyph.step}
              value={params.glyph}
              format={(v) => format("glyph", v)}
              onChange={(v) => update({ glyph: v })}
            />

            <Slider
              id="la-weight"
              label={LABELS.weight}
              min={RANGES.weight.min}
              max={RANGES.weight.max}
              step={RANGES.weight.step}
              value={params.weight}
              format={(v) => format("weight", v)}
              onChange={(v) => update({ weight: v })}
            />
          </div>
        </section>

        <section aria-labelledby="motion-heading" className="flex flex-col gap-3">
          <h2
            id="motion-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground"
          >
            Motion
          </h2>
          <div className="flex flex-col gap-4">
            <Slider
              id="la-density"
              label={LABELS.density}
              min={RANGES.density.min}
              max={RANGES.density.max}
              step={RANGES.density.step}
              value={params.density}
              format={(v) => format("density", v)}
              onChange={(v) => update({ density: v })}
            />

            <Switch
              id="la-wind-auto"
              label="Auto wind"
              checked={params.wind === null}
              onChange={handleAutoWind}
            />

            {params.wind !== null && (
              <Slider
                id="la-wind"
                label={LABELS.wind}
                min={RANGES.wind.min}
                max={RANGES.wind.max}
                step={RANGES.wind.step}
                value={windSliderValue}
                format={(v) => format("wind", v)}
                onChange={(v) => update({ wind: v })}
              />
            )}

            <Slider
              id="la-amp"
              label={LABELS.amp}
              min={RANGES.amp.min}
              max={RANGES.amp.max}
              step={RANGES.amp.step}
              value={params.amp}
              format={(v) => format("amp", v)}
              onChange={(v) => update({ amp: v })}
            />

            <Slider
              id="la-drift"
              label={LABELS.drift}
              min={RANGES.drift.min}
              max={RANGES.drift.max}
              step={RANGES.drift.step}
              value={params.drift}
              format={(v) => format("drift", v)}
              onChange={(v) => update({ drift: v })}
            />

            <Slider
              id="la-lean"
              label={LABELS.lean}
              min={RANGES.lean.min}
              max={RANGES.lean.max}
              step={RANGES.lean.step}
              value={params.lean}
              format={(v) => format("lean", v)}
              onChange={(v) => update({ lean: v })}
            />

            <Slider
              id="la-loop"
              label={LABELS.loop}
              min={RANGES.loop.min}
              max={RANGES.loop.max}
              step={RANGES.loop.step}
              value={params.loop}
              format={(v) => format("loop", v)}
              onChange={(v) => update({ loop: v })}
            />
          </div>
        </section>

        <section aria-labelledby="light-heading" className="flex flex-col gap-3">
          <h2
            id="light-heading"
            className="text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground"
          >
            Light
          </h2>
          <Slider
            id="la-light"
            label={LABELS.light}
            min={RANGES.light.min}
            max={RANGES.light.max}
            step={RANGES.light.step}
            value={params.light}
            format={(v) => format("light", v)}
            onChange={(v) => update({ light: v })}
          />
        </section>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={handleCopyLink}
            className="min-w-[6.5rem] justify-center"
          >
            {copied ? "Copied" : "Copy link"}
          </Button>

          {!isDefault && <Button onClick={handleReset}>Reset</Button>}
        </div>
      </aside>

      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
    </div>
  );
}
