import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import type { Config, PaletteId, Theme } from "./config";
import { DEFAULT_CONFIG, PALETTES } from "./config";
import { CHAPTERS, chapterIndexAt, progressToTau, tauToProgress } from "./timeline";
import { createRenderer } from "./render";
import type { Renderer } from "./render/types";
import { Dashboard } from "./ui/Dashboard";
import { ControlPanel } from "./ui/ControlPanel";
import { Deck } from "./ui/Deck";
import type { Dir } from "./ui/Deck";

interface EngineApi {
  setDir: (d: Dir) => void;
  jumpTo: (p: number, instant: boolean) => void;
  stepChapter: (delta: number) => void;
}

const DURATION_MS = 20000;
const DPR_CAP = 1.6;
const DASH_TAU = 19;
const STORYBOARD = [3.2, 4.4, 6.2, 10.8, 14.8, 17.2, 19, 22.6];
const SB_PROGRESS = STORYBOARD.map((t) => tauToProgress(t));
const HEADING_RANGES = [
  { a: 3.2, b: 3.9 },
  { a: 5.0, b: 7.6 },
  { a: 14.0, b: 15.7 },
];

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

function numParam(q: URLSearchParams, key: string, lo: number, hi: number, step: number): number | null {
  const raw = q.get(key);
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  const snapped = Math.round(clamp(n, lo, hi) / step) * step;
  return Number(snapped.toFixed(4));
}

function isPaletteId(v: string | null): v is PaletteId {
  return v === "gold" || v === "cobalt" || v === "emerald" || v === "silver";
}

function readInitial(): { config: Config; progress: number | null } {
  const q = new URLSearchParams(window.location.search);
  const config: Config = { ...DEFAULT_CONFIG };

  const density = numParam(q, "density", 0.25, 2, 0.05);
  if (density !== null) config.density = density;
  const bloom = numParam(q, "bloom", 0, 2, 0.05);
  if (bloom !== null) config.bloom = bloom;
  const exposure = numParam(q, "exposure", 0.4, 2, 0.05);
  if (exposure !== null) config.exposure = exposure;
  const damping = numParam(q, "damping", 0, 600, 10);
  if (damping !== null) config.damping = damping;

  const pal = q.get("palette");
  const palId = pal === null ? null : pal.trim().toLowerCase();
  if (isPaletteId(palId)) config.palette = palId;

  const theme = q.get("theme");
  const themeId = theme === null ? null : theme.trim().toLowerCase();
  if (themeId === "light" || themeId === "dark") config.theme = themeId;

  let progress: number | null = null;
  const pRaw = q.get("p");
  if (pRaw !== null && pRaw.trim() !== "") {
    const n = Number(pRaw.trim());
    if (Number.isFinite(n)) progress = clamp(n, 0, 1);
  }

  return { config, progress };
}

function snapTau(p: number): number {
  let best = STORYBOARD[0];
  let bestD = Infinity;
  for (let i = 0; i < STORYBOARD.length; i++) {
    const d = Math.abs(SB_PROGRESS[i] - p);
    if (d < bestD) {
      bestD = d;
      best = STORYBOARD[i];
    }
  }
  return best;
}

function applyHeading(
  el: HTMLHeadingElement | null,
  tau: number,
  range: { a: number; b: number },
): void {
  if (!el) return;
  const edge = 0.35;
  const pin = clamp((tau - (range.a - edge)) / edge, 0, 1);
  const pout = clamp((range.b + edge - tau) / edge, 0, 1);
  let o = Math.min(pin, pout);
  o = o * o * (3 - 2 * o);
  const value = o.toFixed(3);
  if (el.style.opacity !== value) el.style.opacity = value;
  const vis = o > 0.001 ? "visible" : "hidden";
  if (el.style.visibility !== vis) el.style.visibility = vis;
}

function buildShareUrl(config: Config, progress: number): string {
  const url = new URL(window.location.href);
  const q = url.searchParams;
  q.set("density", String(config.density));
  q.set("bloom", String(config.bloom));
  q.set("exposure", String(config.exposure));
  q.set("damping", String(config.damping));
  q.set("palette", config.palette);
  if (config.theme) q.set("theme", config.theme);
  else q.delete("theme");
  q.set("p", clamp(progress, 0, 1).toFixed(4));
  return url.toString();
}

export default function App() {
  const [boot] = useState(readInitial);
  const [config, setConfig] = useState<Config>(boot.config);
  const [systemDark, setSystemDark] = useState<boolean>(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [reduced, setReduced] = useState<boolean>(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [playing, setPlaying] = useState<Dir>(0);
  const [chapter, setChapter] = useState<string>(CHAPTERS[0].id);
  const [copied, setCopied] = useState<"share" | "config" | null>(null);
  const [copyFailed, setCopyFailed] = useState<"share" | "config" | null>(null);
  const [panelEnter, setPanelEnter] = useState(false);
  const [notice, setNotice] = useState("");

  const stageRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const dashRef = useRef<HTMLDivElement | null>(null);
  const headingARef = useRef<HTMLHeadingElement | null>(null);
  const headingBRef = useRef<HTMLHeadingElement | null>(null);
  const headingCRef = useRef<HTMLHeadingElement | null>(null);
  const timelineRef = useRef<HTMLInputElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const panelToggleRef = useRef<HTMLButtonElement | null>(null);
  const scrubbingRef = useRef(false);
  const apiRef = useRef<EngineApi | null>(null);
  const currentPRef = useRef(0);
  const chapterIndexRef = useRef(0);
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});

  const resolvedTheme: Theme = config.theme ?? (systemDark ? "dark" : "light");

  // Mirrors read by the render loop and by event handlers.
  const configRef = useRef(config);
  configRef.current = config;
  const themeRef = useRef<Theme>(resolvedTheme);
  themeRef.current = resolvedTheme;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const playingRef = useRef<Dir>(playing);
  playingRef.current = playing;

  /* ---------------- system preferences ---------------- */

  useEffect(() => {
    const mqDark = window.matchMedia("(prefers-color-scheme: dark)");
    const onDark = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mqDark.addEventListener("change", onDark);

    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onReduced = (e: MediaQueryListEvent) => setReduced(e.matches);
    mqReduced.addEventListener("change", onReduced);

    return () => {
      mqDark.removeEventListener("change", onDark);
      mqReduced.removeEventListener("change", onReduced);
    };
  }, []);

  /* ---------------- theme + palette on <html> ---------------- */

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.dataset.palette = config.palette;
    root.style.colorScheme = resolvedTheme;
    const p = PALETTES[config.palette];
    root.style.setProperty("--c-bg", resolvedTheme === "dark" ? p.darkBg : p.lightBg);
  }, [resolvedTheme, config.palette]);

  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add("no-transition");
    setConfig((c) => {
      const current: Theme = c.theme ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      return { ...c, theme: current === "dark" ? "light" : "dark" };
    });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove("no-transition"));
    });
  }, []);

  /* ---------------- URL sync ---------------- */

  const urlTimer = useRef<number | null>(null);
  const firstUrlSync = useRef(true);

  useEffect(() => {
    if (firstUrlSync.current) {
      firstUrlSync.current = false;
      return;
    }
    if (urlTimer.current !== null) window.clearTimeout(urlTimer.current);
    urlTimer.current = window.setTimeout(() => {
      urlTimer.current = null;
      const url = new URL(window.location.href);
      const q = url.searchParams;
      const c = config;
      q.set("density", String(c.density));
      q.set("bloom", String(c.bloom));
      q.set("exposure", String(c.exposure));
      q.set("damping", String(c.damping));
      q.set("palette", c.palette);
      if (c.theme) q.set("theme", c.theme);
      else q.delete("theme");
      window.history.replaceState(null, "", url.toString());
    }, 200);

    return () => {
      if (urlTimer.current !== null) {
        window.clearTimeout(urlTimer.current);
        urlTimer.current = null;
      }
    };
  }, [config]);

  /* ---------------- clipboard ---------------- */

  const copyText = useCallback(async (text: string, kind: "share" | "config") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFailed(null);
      setCopied(kind);
      setNotice("已复制");
    } catch {
      setCopied(null);
      setCopyFailed(kind);
      setNotice("复制失败");
    }
  }, []);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!copyFailed) return;
    const t = window.setTimeout(() => setCopyFailed(null), 1500);
    return () => window.clearTimeout(t);
  }, [copyFailed]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 1500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const onShare = useCallback(() => {
    void copyText(buildShareUrl(config, currentPRef.current), "share");
  }, [config, copyText]);

  const onCopyConfig = useCallback(() => {
    void copyText(JSON.stringify(config, null, 2), "config");
  }, [config, copyText]);

  const onReset = useCallback(() => {
    setConfig((c) => ({ ...DEFAULT_CONFIG, theme: c.theme }));
  }, []);

  const patchConfig = useCallback((patch: Partial<Config>) => {
    setConfig((c) => ({ ...c, ...patch }));
  }, []);

  const togglePanel = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (panelOpen) {
        setPanelOpen(false);
        return;
      }
      // Keyboard activation (detail === 0) opens without animation.
      setPanelEnter(e.detail > 0);
      setPanelOpen(true);
    },
    [panelOpen],
  );

  useEffect(() => {
    if (!panelOpen) return;
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target as Node | null;
      if (!target) return;
      const panel = document.getElementById("control-panel");
      if (panel?.contains(target)) return;
      if (panelToggleRef.current?.contains(target)) return;
      setPanelOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [panelOpen]);

  useEffect(() => {
    const root = document.documentElement;
    if (panelOpen) root.dataset.panel = "open";
    else delete root.dataset.panel;
  }, [panelOpen]);

  /* ---------------- playback controls ---------------- */

  const togglePlay = useCallback(() => {
    if (reducedRef.current) {
      apiRef.current?.stepChapter(1);
      return;
    }
    apiRef.current?.setDir(playingRef.current === 0 ? 1 : 0);
  }, []);

  const playReverse = useCallback(() => {
    if (reducedRef.current) {
      apiRef.current?.stepChapter(-1);
      return;
    }
    apiRef.current?.setDir(playingRef.current === -1 ? 0 : -1);
  }, []);

  const jumpToChapter = useCallback((tau: number, instant: boolean) => {
    apiRef.current?.jumpTo(tauToProgress(tau), instant);
  }, []);

  const scrubStart = useCallback(() => {
    scrubbingRef.current = true;
  }, []);

  const scrubEnd = useCallback(() => {
    scrubbingRef.current = false;
  }, []);

  const scrub = useCallback((p: number) => {
    apiRef.current?.jumpTo(p, false);
  }, []);

  useEffect(() => {
    const end = (): void => {
      scrubbingRef.current = false;
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, []);

  useEffect(() => {
    if (reduced) apiRef.current?.setDir(0);
  }, [reduced]);

  /* ---------------- render engine ---------------- */

  useEffect(() => {
    const stage = stageRef.current;
    const host = hostRef.current;
    if (!stage || !host) return;

    let renderer: Renderer | null = null;
    try {
      renderer = createRenderer(host);
      stage.dataset.renderer = renderer.kind;
    } catch {
      renderer = null;
      stage.dataset.renderer = "none";
    }

    let raf = 0;
    let disposed = false;
    const started = performance.now();
    let last = started;

    let width = 0;
    let height = 0;
    let dpr = 1;

    let target = 0;
    let current = 0;
    let dir: Dir = 0;
    let lastWriteY = -1;
    let introAnim = boot.progress === null || boot.progress <= 0.001;
    let dashHidden = true;
    let lastChapterId = "";
    let lastKey = "";
    let lastFill = "";

    const maxScroll = (): number =>
      Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

    const writeScroll = (y: number): void => {
      lastWriteY = y;
      window.scrollTo(0, y);
    };

    const stop = (): void => {
      if (dir === 0) return;
      dir = 0;
      playingRef.current = 0;
      setPlaying(0);
    };

    const setDir = (d: Dir): void => {
      if (reducedRef.current) {
        stop();
        return;
      }
      if (d === 0) {
        stop();
        return;
      }
      if (d === 1 && target >= 0.999) {
        target = 0;
        current = 0;
        writeScroll(0);
      } else if (d === -1 && target <= 0.001) {
        target = 1;
        current = 1;
        writeScroll(maxScroll());
      }
      dir = d;
      playingRef.current = d;
      setPlaying(d);
    };

    const jumpTo = (p: number, instant: boolean): void => {
      stop();
      target = clamp(p, 0, 1);
      if (instant || reducedRef.current) current = target;
      writeScroll(target * maxScroll());
    };

    const stepChapter = (delta: number): void => {
      const idx = clamp(chapterIndexRef.current + delta, 0, CHAPTERS.length - 1);
      if (idx === chapterIndexRef.current) return;
      chapterIndexRef.current = idx;
      jumpTo(tauToProgress(CHAPTERS[idx].tau), true);
    };

    apiRef.current = { setDir, jumpTo, stepChapter };

    /* initial position */

    const initP =
      boot.progress !== null ? clamp(boot.progress, 0, 1) : clamp(window.scrollY / maxScroll(), 0, 1);
    target = initP;
    current = initP;
    currentPRef.current = initP;
    if (initP > 0.001) introAnim = false;
    if (boot.progress !== null) writeScroll(initP * maxScroll());

    /* sizing */

    const measure = (): void => {
      const r = host.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      const d = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      if (w === width && h === height && d === dpr) return;
      width = w;
      height = h;
      dpr = d;
      renderer?.resize(w, h, d);
    };

    const ro = new ResizeObserver(measure);
    ro.observe(host);
    measure();

    /* input handling */

    const onScroll = (): void => {
      if (disposed) return;
      const y = window.scrollY;
      if (dir !== 0 && Math.abs(y - lastWriteY) < 2) return;
      if (dir !== 0) stop();
      target = clamp(y / maxScroll(), 0, 1);
    };

    const onUserInput = (): void => {
      if (dir !== 0) stop();
    };

    const onVisibility = (): void => {
      if (!document.hidden) return;
      stop();
      last = performance.now();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onUserInput, { passive: true });
    window.addEventListener("touchstart", onUserInput, { passive: true });

    /* loop */

    const frame = (now: number): void => {
      if (disposed) return;
      raf = requestAnimationFrame(frame);

      const elapsed = Math.max(0, now - last);
      last = now;
      const dt = Math.min(elapsed, 100);
      const dtPlay = Math.min(elapsed, 1000);

      const reducedNow = reducedRef.current;
      const cfg = configRef.current;

      if (reducedNow && dir !== 0) stop();

      if (dir !== 0) {
        target = clamp(target + (dir * dtPlay) / DURATION_MS, 0, 1);
        writeScroll(target * maxScroll());
        if (target <= 0 || target >= 1) stop();
      }

      if (reducedNow || cfg.damping <= 0) {
        current = target;
      } else {
        const k = 1 - Math.exp(-dt / Math.max(cfg.damping, 1));
        current += (target - current) * k;
        if (Math.abs(target - current) < 0.00002) current = target;
      }
      currentPRef.current = current;

      const tau = reducedNow ? snapTau(current) : progressToTau(current);

      /* chapter */

      const ci = chapterIndexAt(tau);
      chapterIndexRef.current = ci;
      const cid = CHAPTERS[ci].id;
      if (cid !== lastChapterId) {
        lastChapterId = cid;
        stage.dataset.chapter = cid;
        setChapter(cid);
      }

      /* stage data attributes */

      if (renderer && stage.dataset.renderer !== renderer.kind) {
        stage.dataset.renderer = renderer.kind;
      }

      const playStr = dir === 0 ? "false" : "true";
      if (stage.dataset.playing !== playStr) stage.dataset.playing = playStr;
      const reducedStr = reducedNow ? "true" : "false";
      if (stage.dataset.reduced !== reducedStr) stage.dataset.reduced = reducedStr;
      if (stage.dataset.palette !== cfg.palette) stage.dataset.palette = cfg.palette;

      /* timeline readout */

      const tl = timelineRef.current;
      if (tl) {
        if (!scrubbingRef.current) {
          const v = String(Math.round(current * 1000));
          if (tl.value !== v) tl.value = v;
        }
        const vt = `${Math.round(current * 100)}%`;
        if (tl.getAttribute("aria-valuetext") !== vt) tl.setAttribute("aria-valuetext", vt);
        const fill = `${(current * 100).toFixed(2)}%`;
        if (lastFill !== fill) {
          lastFill = fill;
          tl.style.setProperty("--fill", fill);
        }
      }
      if (pctRef.current) {
        const s = `${Math.round(current * 100)}%`;
        if (pctRef.current.textContent !== s) pctRef.current.textContent = s;
      }

      /* scene headings */

      applyHeading(headingARef.current, tau, HEADING_RANGES[0]);
      applyHeading(headingBRef.current, tau, HEADING_RANGES[1]);
      applyHeading(headingCRef.current, tau, HEADING_RANGES[2]);

      /* dashboard rise */

      const dashEl = dashRef.current;
      if (dashEl) {
        const t = clamp((tau - DASH_TAU) / (22.6 - DASH_TAU), 0, 1);
        const e = t * t * (3 - 2 * t);
        const hidden = t <= 0.0005;
        if (hidden !== dashHidden) {
          dashHidden = hidden;
          dashEl.style.visibility = hidden ? "hidden" : "visible";
          dashEl.toggleAttribute("inert", hidden);
          if (hidden) dashEl.setAttribute("aria-hidden", "true");
          else dashEl.removeAttribute("aria-hidden");
        }
        if (!hidden) {
          const s = 0.62 + 0.38 * e;
          dashEl.style.opacity = e.toFixed(3);
          dashEl.style.transform = `translate3d(0, ${((1 - e) * 16).toFixed(2)}vh, 0) scale(${s.toFixed(3)})`;
        }
      }

      /* renderer */

      let intro = 1;
      if (!reducedNow && introAnim) {
        intro = clamp((now - started) / 1500, 0, 1);
        if (intro >= 1) {
          intro = 1;
          introAnim = false;
        }
      }
      const time = reducedNow ? 0 : (now - started) / 1000;

      const key = `${tau.toFixed(3)}|${time.toFixed(2)}|${intro.toFixed(2)}|${cfg.density},${cfg.bloom},${cfg.exposure},${cfg.damping},${cfg.palette},${cfg.theme}|${themeRef.current}|${width}x${height}@${dpr}`;
      if (!reducedNow || key !== lastKey) {
        lastKey = key;
        renderer?.render({
          tau,
          time,
          intro,
          config: cfg,
          theme: themeRef.current,
          reduced: reducedNow,
        });
      }
    };

    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onUserInput);
      window.removeEventListener("touchstart", onUserInput);
      apiRef.current = null;
      try {
        renderer?.dispose();
      } catch {
        /* ignore dispose failures */
      }
      if (host.firstChild) host.replaceChildren();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- keyboard ---------------- */

  useEffect(() => {
    keyRef.current = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;

      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName ?? "";

      if (e.key === "Escape") {
        if (panelOpen) {
          setPanelOpen(false);
          panelToggleRef.current?.focus();
          e.preventDefault();
        }
        return;
      }

      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || targetEl?.isContentEditable) {
        return;
      }

      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
          apiRef.current?.stepChapter(1);
          e.preventDefault();
          break;
        case "ArrowLeft":
        case "ArrowUp":
          apiRef.current?.stepChapter(-1);
          e.preventDefault();
          break;
        case " ":
          if (tag === "BUTTON") return;
          togglePlay();
          e.preventDefault();
          break;
        case "Home":
          apiRef.current?.jumpTo(0, true);
          e.preventDefault();
          break;
        case "End":
          apiRef.current?.jumpTo(1, true);
          e.preventDefault();
          break;
        default:
          break;
      }
    };
  });

  useEffect(() => {
    const h = (e: KeyboardEvent): void => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /* ---------------- markup ---------------- */

  return (
    <>
      <div id="track" className="track" aria-hidden="true" />

      <div id="stage" ref={stageRef}>
        <div ref={hostRef} className="absolute inset-0" />
      </div>

      <h1 ref={headingARef} className="heading heading-a">
        清洁能源网格
      </h1>
      <h2 ref={headingBRef} className="heading heading-b">
        全域互联
      </h2>
      <h2 ref={headingCRef} className="heading heading-c">
        能量汇流
      </h2>

      <header className="chrome-top">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
            <polygon points="4.2,3 7.2,3 5,15 2,15" fill="currentColor" opacity="0.45" />
            <polygon points="8.6,3 11.6,3 9.4,15 6.4,15" fill="currentColor" opacity="0.7" />
            <polygon points="13,3 16,3 13.8,15 10.8,15" fill="currentColor" />
          </svg>
          <span>Ambrel 电网</span>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="btn btn-icon"
            aria-label={resolvedTheme === "dark" ? "切换到浅色" : "切换到深色"}
            title={resolvedTheme === "dark" ? "切换到浅色" : "切换到深色"}
            onClick={toggleTheme}
          >
            {resolvedTheme === "dark" ? (
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none">
                <circle cx="12" cy="12" r="4.2" fill="currentColor" />
                <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6" />
                </g>
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none">
                <path
                  d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8Z"
                  fill="currentColor"
                />
              </svg>
            )}
          </button>

          <button
            type="button"
            ref={panelToggleRef}
            className="btn"
            aria-expanded={panelOpen}
            aria-controls="control-panel"
            onClick={togglePanel}
          >
            调参
          </button>
        </div>
      </header>

      <Dashboard ref={dashRef} />

      <Deck
        timelineRef={timelineRef}
        pctRef={pctRef}
        playing={playing}
        reduced={reduced}
        chapter={chapter}
        onPlayReverse={playReverse}
        onTogglePlay={togglePlay}
        onScrubStart={scrubStart}
        onScrubEnd={scrubEnd}
        onScrub={scrub}
        onJumpChapter={jumpToChapter}
      />

      {panelOpen && (
        <ControlPanel
          config={config}
          onChange={patchConfig}
          onShare={onShare}
          onCopyConfig={onCopyConfig}
          onReset={onReset}
          copied={copied}
          failed={copyFailed}
          entering={panelEnter}
          notice={notice}
        />
      )}
    </>
  );
}
