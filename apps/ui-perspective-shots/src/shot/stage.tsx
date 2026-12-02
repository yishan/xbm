import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { BOARD_H, BOARD_SHOTS, BOARD_W, Board } from "./board";
import { SETTLED_T } from "./sample-data";
import { blurScale, PRESETS, SUBJECTS } from "./params";
import type { ShotState, SubjectId } from "./params";
import {
  VH,
  VIGNETTE,
  VW,
  Z,
  drawGrain,
  focusAtCenter,
  optics,
  rigTransform,
  sceneTransform,
  trackCam,
} from "./engine";
import type { Cam, Focus } from "./engine";

const IFRAME_SHOTS: readonly { tx: number; ty: number }[] = [
  { tx: 900, ty: 620 },
  { tx: 1240, ty: 760 },
  { tx: 1560, ty: 900 },
];

export type StageProps = {
  state: ShotState;
  playing: boolean;
  reduced: boolean;
  dark: boolean;
  timeRef: RefObject<number>;
};

export type Shot = {
  cam: Cam;
  focus: Focus;
  index: number;
};

export function shotAt(state: ShotState, t: number, reduced: boolean): Shot {
  const preset = PRESETS.find((p) => p.id === state.preset) ?? PRESETS[0]!;
  const values = state.values;
  const targets = state.subject === "board" ? BOARD_SHOTS : IFRAME_SHOTS;

  let index = 0;
  let cam: Cam;

  if (reduced || values.drift === 0) {
    const target = targets[0]!;
    cam = {
      rx: values.tilt,
      rz: values.rotation,
      p: values.focal,
      dz: preset.dz,
      tx: target.tx,
      ty: target.ty,
      ox: 0,
      oy: 40,
    };
  } else {
    const dur = 320 / ((values.drift / 100) * VW);
    index = Math.floor(t / dur) % targets.length;
    const local = t - Math.floor(t / dur) * dur;
    const target = targets[index]!;
    const base: Cam = {
      rx: values.tilt,
      rz: values.rotation,
      p: values.focal,
      dz: preset.dz,
      tx: target.tx,
      ty: target.ty,
      ox: 0,
      oy: 40,
    };
    cam = trackCam(base, 160, -160, dur, local);
  }

  const focus = focusAtCenter(cam, {
    band: preset.band,
    r1: preset.r1,
    r2: preset.r2,
    b1: preset.b1,
    b2: preset.b2,
  });

  return { cam, focus, index };
}

export function stillEntry(
  state: ShotState,
  t: number,
  reduced: boolean,
): string {
  const shot = shotAt(state, t, reduced);
  const cam = shot.cam;
  const focus = shot.focus;
  const scale = blurScale(state.values.aperture);
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const entry = {
    cam: {
      scene: "home",
      tx: round1(cam.tx),
      ty: round1(cam.ty),
      rx: round1(cam.rx),
      rz: round1(cam.rz),
      dz: round1(cam.dz),
      ox: round1(cam.ox),
      oy: round1(cam.oy),
      p: round1(cam.p),
    },
    focus: {
      x: round1(focus.x),
      y: round1(focus.y),
      band: round1(focus.band),
      r1: round1(focus.r1),
      r2: round1(focus.r2),
      b1: round1(focus.b1 * scale),
      b2: round1(focus.b2 * scale),
    },
  };

  return JSON.stringify(entry, null, 2);
}

function applyTheme(frame: HTMLIFrameElement | null, dark: boolean) {
  try {
    const root = frame?.contentDocument?.documentElement;
    if (!root) return;

    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    root.style.colorScheme = dark ? "dark" : "light";
  } catch {
    // Same-origin access may throw; leave the iframe theme unchanged.
  }
}

export function subjectUrl(id: SubjectId): string {
  if (id === "board") return "";
  return import.meta.env.DEV
    ? `https://li.yishan.app/${id}/`
    : new URL(`../${id}/`, document.baseURI).href;
}

export function Stage({ state, playing, reduced, dark, timeRef }: StageProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement>(null);
  const grainFrameRef = useRef(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const darkRef = useRef(dark);
  const themeTimeoutsRef = useRef<number[]>([]);

  const [scale, setScale] = useState(0);
  const [t, setT] = useState(0);
  const tRef = useRef(t);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const update = () => setScale(el.clientWidth / VW);
    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = grainCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    drawGrain(ctx, grainFrameRef.current);
  }, []);

  useEffect(() => {
    tRef.current = t;
    timeRef.current = t;
  }, [t, timeRef]);

  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  useEffect(() => {
    applyTheme(iframeRef.current, dark);
  }, [dark, state.subject]);

  useEffect(() => {
    return () => {
      themeTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
      themeTimeoutsRef.current = [];
    };
  }, [state.subject]);

  useEffect(() => {
    if (!playing || reduced) return;

    const canvas = grainCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const delta = Math.min(Math.max(0, (now - last) / 1000), 0.1);
      last = now;

      const next = tRef.current + delta;
      tRef.current = next;
      setT(next);

      grainFrameRef.current += 1;
      drawGrain(ctx, grainFrameRef.current);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, reduced, timeRef]);

  const shot = shotAt(state, t, reduced);
  const cam = shot.cam;
  const focus = shot.focus;
  const o = optics(
    cam,
    focus,
    blurScale(state.values.aperture),
    state.values.falloff / 100,
  );
  const boardT = SETTLED_T + (reduced ? 0 : t);
  const label =
    SUBJECTS.find((entry) => entry.id === state.subject)?.label ??
    state.subject;

  const handleIframeLoad = () => {
    const frame = iframeRef.current;
    applyTheme(frame, darkRef.current);
    themeTimeoutsRef.current.push(
      window.setTimeout(() => applyTheme(iframeRef.current, darkRef.current), 300),
      window.setTimeout(() => applyTheme(iframeRef.current, darkRef.current), 1200),
    );
  };

  return (
    <div
      ref={outerRef}
      className="relative w-full aspect-video overflow-hidden rounded-[12px] bg-stage"
      role="img"
      aria-label="Shot preview"
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: VW,
          height: VH,
          transform: `scale(${scale})`,
          transformOrigin: "0 0",
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            perspective: `${cam.p}px`,
            perspectiveOrigin: "50% 50%",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 0,
              height: 0,
              transformStyle: "preserve-3d",
              transform: rigTransform(cam),
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                transformStyle: "preserve-3d",
                transform: sceneTransform(cam),
              }}
            >
              <div
                className="overflow-hidden rounded-[14px]"
                style={{ zoom: Z, width: BOARD_W, height: BOARD_H }}
              >
                {state.subject === "board" ? (
                  <Board t={boardT} />
                ) : (
                  <iframe
                    key={state.subject}
                    ref={iframeRef}
                    src={subjectUrl(state.subject)}
                    title={label}
                    width={BOARD_W}
                    height={BOARD_H}
                    tabIndex={-1}
                    aria-hidden="true"
                    loading="lazy"
                    className="block border-0 bg-background pointer-events-none"
                    onLoad={handleIframeLoad}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backdropFilter: `blur(${o.b1}px)`,
            WebkitBackdropFilter: `blur(${o.b1}px)`,
            maskImage: o.soft,
            WebkitMaskImage: o.soft,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backdropFilter: `blur(${o.b2}px)`,
            WebkitBackdropFilter: `blur(${o.b2}px)`,
            maskImage: o.heavy,
            WebkitMaskImage: o.heavy,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: o.light }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: VIGNETTE }}
        />
        <canvas
          ref={grainCanvasRef}
          width={640}
          height={360}
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{ opacity: state.values.grain / 100 }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
