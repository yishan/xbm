import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Segmented, Slider } from "@/ui/controls";
import { DEFAULTS, RANGES, format, SAMPLES } from "@/living/params";
import type { SampleId } from "@/living/params";
import {
  LivingEngine,
  canRecord,
  hasWebGL2,
  recordLoop,
} from "@/living/engine";
import { makeSample, makeTextMark } from "@/living/samples";

const frameOptions: { id: "wide" | "tall"; label: string }[] = [
  { id: "wide", label: "横屏 16:9" },
  { id: "tall", label: "竖屏 9:16" },
];

const sourceOptions: {
  id: "hall" | "meadow" | "wheat" | "text";
  label: string;
}[] = [
  ...SAMPLES.map((sample) => ({
    id: sample.id as "hall" | "meadow" | "wheat",
    label: sample.zh,
  })),
  { id: "text", label: "文字" },
];

const modeOptions: { id: "ascii" | "flow"; label: string }[] = [
  { id: "ascii", label: "ASCII" },
  { id: "flow", label: "草丝" },
];

export function Standby({
  reduced,
}: {
  reduced: boolean;
}) {
  const [frame, setFrame] = useState<"wide" | "tall">("wide");
  const [source, setSource] = useState<"hall" | "meadow" | "wheat" | "text">(
    "hall"
  );
  const [text, setText] = useState("欢迎参观");
  const [mode, setMode] = useState<"ascii" | "flow">("ascii");
  const [loop, setLoop] = useState(DEFAULTS.loop);
  const [playing, setPlaying] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [unsupported, setUnsupported] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [announcement, setAnnouncement] = useState<{ id: number; text: string }>(
    { id: 0, text: "" }
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LivingEngine | null>(null);
  const cancelRecordingRef = useRef<(() => void) | null>(null);
  const cancelRequestedRef = useRef(false);
  const priorPlayingRef = useRef(true);
  const lastProgressUpdateRef = useRef(0);
  const mountedRef = useRef(true);

  const announce = useCallback((text: string) => {
    setAnnouncement((prev) => ({ id: prev.id + 1, text }));
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const togglePlaying = useCallback(() => {
    const next = !playing;
    setPlaying(next);
    announce(next ? "播放中" : "已暂停");
  }, [playing, announce]);

  const handleCancelRecording = useCallback(() => {
    cancelRequestedRef.current = true;
    cancelRecordingRef.current?.();
    announce("已取消录制");
  }, [announce]);

  const handleStartRecording = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || recording || !canRecord()) return;

    priorPlayingRef.current = playing;
    cancelRequestedRef.current = false;
    setRecording(true);
    setRecordProgress(0);
    lastProgressUpdateRef.current = 0;

    const { done, cancel } = recordLoop(engine, (fraction) => {
      const now = performance.now();
      if (now - lastProgressUpdateRef.current >= 100) {
        lastProgressUpdateRef.current = now;
        setRecordProgress(Math.min(100, Math.round(fraction * 100)));
      }
    });

    cancelRecordingRef.current = cancel;

    done
      .then((blob) => {
        const size = engine.outputSize;
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `living-ascii-standby-${size.width}x${size.height}.webm`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        if (!cancelRequestedRef.current) {
          announce("已保存 WebM");
        }
      })
      .catch(() => {
        if (!cancelRequestedRef.current) {
          announce("录制失败");
        }
      })
      .finally(() => {
        cancelRecordingRef.current = null;
        if (!mountedRef.current || engineRef.current !== engine) return;

        setRecording(false);
        setRecordProgress(0);

        const previous = priorPlayingRef.current;
        setPlaying(previous);
        if (previous) engine.play();
        else engine.pause();
        engine.start();
      });
  }, [playing, recording, announce]);

  useEffect(() => {
    if (!canvasRef.current) return;

    if (!hasWebGL2()) {
      setUnsupported(true);
      return;
    }

    let engine: LivingEngine | null = null;
    try {
      engine = new LivingEngine(canvasRef.current);
    } catch {
      setUnsupported(true);
      return;
    }

    engineRef.current = engine;

    if (engine.isSoftware) {
      setPlaying(false);
    }

    setEngineReady(true);

    return () => {
      cancelRecordingRef.current?.();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engineReady || unsupported) return;

    engine.setReduced(reduced);
    engine.setSettings({
      ...DEFAULTS,
      mode,
      loop,
      glyph: 1,
      paper: false,
    });

    const screen = screenRef.current;
    if (screen) {
      engine.setSize(screen.clientWidth, screen.clientHeight);
    }

    if (playing) engine.play();
    else engine.pause();

    if (source === "text") {
      const timer = window.setTimeout(() => {
        const canvas = makeTextMark(
          text,
          frame === "wide" ? 1600 : 900,
          frame === "wide" ? 900 : 1600
        );
        engine.setSource(canvas);
        engine.start();
      }, 300);

      return () => window.clearTimeout(timer);
    }

    const canvas = makeSample(
      source as SampleId,
      frame === "wide" ? 1600 : 1000,
      frame === "wide" ? 1000 : 1600
    );
    engine.setSource(canvas);
    engine.start();
  }, [source, frame, text, loop, mode, reduced, playing, unsupported, engineReady]);

  useEffect(() => {
    const screen = screenRef.current;
    if (!screen || unsupported) return;

    let debounceTimer: number | undefined;

    const debouncedResize = () => {
      if (debounceTimer !== undefined) {
        window.clearTimeout(debounceTimer);
      }

      debounceTimer = window.setTimeout(() => {
        const engine = engineRef.current;
        if (engine && !unsupported) {
          engine.setSize(screen.clientWidth, screen.clientHeight);
        }
      }, 120);
    };

    const observer = new ResizeObserver(debouncedResize);
    observer.observe(screen);

    const engine = engineRef.current;
    if (engine) {
      engine.setSize(screen.clientWidth, screen.clientHeight);
    }

    return () => {
      observer.disconnect();
      if (debounceTimer !== undefined) {
        window.clearTimeout(debounceTimer);
      }
    };
  }, [unsupported]);

  const canRecordWebM = canRecord();

  return (
    <div className="flex flex-col gap-4 py-2 md:flex-row md:items-start md:gap-6">
      <div className="flex-1 min-w-0 flex justify-center">
        <div
          className={`rounded-[14px] bg-foreground p-2 dark:bg-surface-raised ${
            frame === "wide" ? "w-full max-w-[976px]" : "w-auto"
          }`}
        >
          <div
            ref={screenRef}
            className={`relative overflow-hidden rounded-[6px] bg-stage ${
              frame === "wide"
                ? "aspect-video w-full"
                : "aspect-[9/16] h-[min(70svh,720px)] max-w-full"
            }`}
          >
            {unsupported ? (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
                此设备不支持 WebGL2
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className={`absolute inset-0 size-full select-none ${
                  mode === "ascii" ? "pixelated" : ""
                }`}
                role="img"
                aria-label="展屏待机画面"
              />
            )}

            <div className="absolute left-2 top-2 rounded-[6px] bg-background px-1.5 py-0.5 text-xs text-muted-foreground pointer-events-none select-none">
              示例数据
            </div>
          </div>
        </div>
      </div>

      <div className="md:w-[280px] md:shrink-0 flex flex-col gap-5">
        <fieldset disabled={recording} className="contents">
          <Segmented
            label="画幅"
            options={frameOptions}
            value={frame}
            onChange={setFrame}
            columns={2}
          />

          <Segmented
            label="画面"
            options={sourceOptions}
            value={source}
            onChange={setSource}
            columns={4}
          />

          {source === "text" ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="standby-text" className="text-sm">
                文字
              </label>
              <input
                type="text"
                id="standby-text"
                value={text}
                maxLength={8}
                onChange={(event) => setText(event.target.value)}
                className="h-9 pointer-coarse:h-11 w-full rounded-[8px] bg-surface px-2.5 text-base md:text-sm"
              />
            </div>
          ) : null}

          <Segmented
            label="模式"
            options={modeOptions}
            value={mode}
            onChange={setMode}
            columns={2}
          />

          <Slider
            id="standby-loop"
            label="循环"
            min={RANGES.loop.min}
            max={RANGES.loop.max}
            step={RANGES.loop.step}
            value={loop}
            format={(v) => format("loop", v)}
            onChange={setLoop}
          />
        </fieldset>

        <div className="flex flex-wrap items-center gap-2">
          {!reduced ? (
            <Button onClick={togglePlaying} disabled={recording}>
              {playing ? "暂停" : "播放"}
            </Button>
          ) : null}

          {canRecordWebM && !reduced && !unsupported ? (
            recording ? (
              <>
                <Button variant="brand" onClick={handleCancelRecording}>
                  取消录制
                </Button>
                <span className="text-sm tabular-nums text-muted-foreground min-w-[5.5rem]">
                  录制中 {recordProgress}%
                </span>
              </>
            ) : (
              <Button variant="brand" onClick={handleStartRecording}>
                录制 WebM
              </Button>
            )
          ) : null}
        </div>
      </div>

      <div aria-live="polite" className="sr-only">
        {announcement.text}
      </div>
    </div>
  );
}
