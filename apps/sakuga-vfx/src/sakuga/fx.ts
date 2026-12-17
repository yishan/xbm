import { ACCENTS } from "./params";
import type { Look, Speed } from "./params";

export type ControlName =
  | "button"
  | "toggle"
  | "slider"
  | "dial"
  | "hold-button"
  | "star-rating"
  | "copy"
  | "segmented"
  | "agent-status"
  | "composer"
  | "command"
  | "notify-stack";

const LOADERS: Record<ControlName, () => Promise<unknown>> = {
  button: () => import("./vendor/button.js"),
  toggle: () => import("./vendor/toggle.js"),
  slider: () => import("./vendor/slider.js"),
  dial: () => import("./vendor/dial.js"),
  "hold-button": () => import("./vendor/hold-button.js"),
  "star-rating": () => import("./vendor/star-rating.js"),
  copy: () => import("./vendor/copy.js"),
  segmented: () => import("./vendor/segmented.js"),
  "agent-status": () => import("./vendor/agent-status.js"),
  composer: () => import("./vendor/composer.js"),
  command: () => import("./vendor/command.js"),
  "notify-stack": () => import("./vendor/notify-stack.js"),
};

const inflight = new Map<ControlName, Promise<unknown>>();

function loadOne(name: ControlName): Promise<unknown> {
  const cached = inflight.get(name);
  if (cached) return cached;
  const p = LOADERS[name]().catch((err: unknown) => {
    inflight.delete(name);
    throw err;
  });
  inflight.set(name, p);
  return p;
}

export async function loadControls(names: ControlName[]): Promise<void> {
  for (const name of names) {
    await loadOne(name);
  }
  await Promise.all(names.map((n) => customElements.whenDefined(`sakuga-${n}`)));
}

type SakugaTune = {
  fxScale: number;
  stiffness: number;
  onTwos: boolean;
  sfxSize: number;
  accent: string;
  theme: string;
};

type SakugaApi = {
  version: number;
  paused: boolean;
  advance(dt: number): void;
  tune: SakugaTune;
  applyTune(): void;
  calm: boolean;
  P: Record<string, unknown>;
};

export function getFx(): SakugaApi | null {
  return (window as unknown as { SakugaFX?: SakugaApi }).SakugaFX ?? null;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const DARK_OVERRIDES: Record<string, string> = {
  "--sk-card": "oklch(0.24 0.03 285)",
  "--sk-ink": "oklch(0.95 0.02 285)",
  "--sk-dim": "oklch(0.72 0.04 285)",
  "--sk-soft": "oklch(0.38 0.08 285)",
  "--sk-pri": "oklch(0.62 0.14 285)",
  "--sk-pri-ink": "oklch(0.95 0.02 285)",
  "--sk-track": "oklch(0.4 0.04 285)",
  "--sk-on-pri": "oklch(0.18 0.03 285)",
  "--sk-row-sel": "oklch(0.36 0.07 285)",
  "--sk-socket": "oklch(0.3 0.04 285)",
};

const DARK_INK_OVERRIDES: Record<string, string> = {
  "--sk-soft": "oklch(0.36 0.01 285)",
  "--sk-pri": "oklch(0.6 0.01 285)",
};

const DARK_KEYS: string[] = Array.from(
  new Set([...Object.keys(DARK_OVERRIDES), ...Object.keys(DARK_INK_OVERRIDES)]),
);

export function applyLook(look: Look, dark: boolean): void {
  const fx = getFx();
  if (!fx) return;

  fx.tune.fxScale = look.fx;
  fx.tune.stiffness = look.spring;
  fx.tune.sfxSize = look.sfx;
  fx.tune.onTwos = look.twos;
  fx.tune.theme = look.palette === "ink" ? "Manga Ink" : "Classic Paper";
  fx.tune.accent = ACCENTS[look.accent];

  const style = document.documentElement.style;
  for (const key of DARK_KEYS) style.removeProperty(key);

  fx.applyTune();

  if (!dark) return;

  for (const [key, value] of Object.entries(DARK_OVERRIDES)) style.setProperty(key, value);
  if (look.palette === "ink") {
    for (const [key, value] of Object.entries(DARK_INK_OVERRIDES)) style.setProperty(key, value);
  }
}

let currentSpeed: Speed = 1;
let rafId: number | null = null;
let lastTs = 0;
let visibilityBound = false;

function cancelLoop(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function frame(now: number): void {
  const fx = getFx();
  if (!fx) {
    rafId = null;
    return;
  }
  const dt = Math.min(0.034, (now - lastTs) / 1000);
  lastTs = now;
  fx.advance(dt * currentSpeed);
  rafId = requestAnimationFrame(frame);
}

function startLoop(): void {
  if (rafId !== null) return;
  lastTs = performance.now();
  rafId = requestAnimationFrame(frame);
}

function onVisibilityChange(): void {
  const fx = getFx();
  if (document.hidden) {
    cancelLoop();
    if (fx) fx.paused = true;
    return;
  }
  lastTs = performance.now();
  setSpeed(currentSpeed);
}

function bindVisibility(): void {
  if (visibilityBound) return;
  visibilityBound = true;
  document.addEventListener("visibilitychange", onVisibilityChange);
}

export function setSpeed(speed: Speed): void {
  currentSpeed = speed;
  bindVisibility();

  const fx = getFx();
  if (!fx) {
    cancelLoop();
    return;
  }

  if (prefersReducedMotion() || speed === 1) {
    cancelLoop();
    fx.paused = document.hidden;
    return;
  }

  fx.paused = true;
  if (document.hidden) {
    cancelLoop();
  } else {
    startLoop();
  }
}

export function stopFx(): void {
  cancelLoop();
  const fx = getFx();
  if (fx) fx.paused = false;
}

export function patchShadow(el: Element | null, css: string, key: string): void {
  const root = el?.shadowRoot;
  if (!root) return;
  if (root.querySelector(`style[data-xbm="${key}"]`)) return;
  const style = document.createElement("style");
  style.setAttribute("data-xbm", key);
  style.textContent = css;
  root.appendChild(style);
}

export function setShadowText(el: Element | null, selector: string, text: string): void {
  const node = el?.shadowRoot?.querySelector(selector);
  if (node) node.textContent = text;
}

export function setShadowAttr(
  el: Element | null,
  selector: string,
  name: string,
  value: string,
): void {
  const node = el?.shadowRoot?.querySelector(selector);
  if (node) node.setAttribute(name, value);
}

export const HIDE_DEMO_CHROME: Partial<Record<ControlName, string>> = {
  dial: "button[data-v],button[data-demo]{display:none!important}",
  "hold-button": ".demo-btn{display:none!important}",
  "agent-status": "[part=controls]{display:none!important}",
  composer: ".demo-btn{display:none!important}",
  command: ".trig{display:none!important}",
  "notify-stack": ".add-btn,.empty{display:none!important}",
};

export const THEME_PATCH: Partial<Record<ControlName, string>> = {
  command:
    '.row[aria-selected="true"]{background:var(--sk-row-sel,#d6d3ff)}@media (pointer:coarse){.row{min-height:44px}}',
  composer:
    ".socket{background:var(--sk-socket,#efeeff)}input:focus-visible{outline:none}.bar:has(input:focus-visible){outline:2.5px solid var(--sk-acc);outline-offset:3px}",
  "notify-stack": "@media (pointer:coarse){.clear{min-height:44px;padding:0 18px}}",
};
