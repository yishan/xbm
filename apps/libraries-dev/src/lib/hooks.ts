/**
 * Shared hooks + capability probes for Libraries.dev.
 * usePageHidden, hasWebGL, useSimLevel (voice-glow simulated level), useCopy.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const TAU = Math.PI * 2;
/** Constant level used while reduced motion is on and the sim would otherwise run. */
const SIM_REDUCED = 0.6;
/** Seconds between speech "sentences" and the length of the short pause inside each. */
const PAUSE_CYCLE = 7.5;
const PAUSE_LEN = 0.7;
/** State is emitted at ~30fps; the loop itself still runs per frame. */
const EMIT_MS = 33;

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/** True while the tab is hidden; subscribes to "visibilitychange". */
export function usePageHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(() => typeof document !== "undefined" && document.hidden);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onChange = () => setHidden(document.hidden);
    onChange();
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  return hidden;
}

let webglProbe: boolean | null = null;

/** WebGL availability, cached. SSR (no document) reports true so nothing flashes away. */
export function hasWebGL(): boolean {
  if (webglProbe !== null) return webglProbe;
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    webglProbe = gl !== null;
  } catch {
    webglProbe = false;
  }
  return webglProbe;
}

/**
 * Simulated voice level 0..1 for voice-glow (never touches the microphone).
 * - active + not reduced: rAF loop, speech-like envelope, occasional short pauses.
 * - inactive: eases back to 0, then stops the loop.
 * - reduced: constant 0.6 while active, no loop.
 * - hidden tab: loop paused; resumes when visible.
 */
export function useSimLevel(active: boolean, reduced: boolean): number {
  const hidden = usePageHidden();
  const [level, setLevel] = useState(0);
  const valueRef = useRef(0);

  useEffect(() => {
    if (reduced) {
      const next = active ? SIM_REDUCED : 0;
      valueRef.current = next;
      setLevel(next);
      return;
    }

    if (!active) {
      if (valueRef.current <= 0.004) {
        valueRef.current = 0;
        setLevel(0);
        return;
      }
      let raf = 0;
      let last = performance.now();
      const decay = (now: number) => {
        const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
        last = now;
        const next = valueRef.current * Math.exp(-dt * 9);
        valueRef.current = next < 0.004 ? 0 : next;
        setLevel(valueRef.current);
        if (valueRef.current > 0) raf = requestAnimationFrame(decay);
      };
      raf = requestAnimationFrame(decay);
      return () => cancelAnimationFrame(raf);
    }

    if (hidden) return;

    let raf = 0;
    const start = performance.now();
    let last = start;
    let lastEmit = start;
    let noise = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      const t = Math.max(0, now - start) / 1000;

      // one-pole smoothed noise in [-1, 1]
      noise += (Math.random() * 2 - 1 - noise) * Math.min(1, dt * 7);

      // syllable carrier at three unrelated rates
      const carrier =
        0.5 * Math.sin(t * TAU * 3.1) +
        0.3 * Math.sin(t * TAU * 5.3 + 1.7) +
        0.2 * Math.sin(t * TAU * 8.7 + 0.4);
      const syllable = 0.5 + 0.5 * carrier;

      const paused = t % PAUSE_CYCLE < PAUSE_LEN;
      const target = paused ? 0 : clamp01(0.38 + 0.34 * syllable + 0.26 * noise);
      valueRef.current = clamp01(valueRef.current + (target - valueRef.current) * Math.min(1, dt * 14));

      if (now - lastEmit >= EMIT_MS) {
        lastEmit = now;
        setLevel(valueRef.current);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, reduced, hidden]);

  return level;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "-9999px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/** Copy helper: `copied` holds the key of the last successful copy for 1.5s. */
export function useCopy(): { copied: string | null; copy: (key: string, text: string) => void } {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const copy = useCallback((key: string, text: string) => {
    void writeClipboard(text).then((ok) => {
      if (!ok) return;
      setCopied(key);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(null), 1500);
    });
  }, []);

  return { copied, copy };
}
