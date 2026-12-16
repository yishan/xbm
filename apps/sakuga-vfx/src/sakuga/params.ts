export type Palette = "paper" | "ink";
export type Accent = "pink" | "orange" | "teal" | "violet";
export type Speed = 1 | 0.5 | 0.25;

export type Look = {
  fx: number;
  spring: number;
  sfx: number;
  twos: boolean;
  palette: Palette;
  accent: Accent;
  speed: Speed;
};

export const DEFAULT_LOOK: Look = {
  fx: 1,
  spring: 1,
  sfx: 1,
  twos: true,
  palette: "paper",
  accent: "pink",
  speed: 1,
};

export const RANGES = {
  fx: { min: 0.4, max: 1.8, step: 0.05 },
  spring: { min: 0.5, max: 2, step: 0.05 },
  sfx: { min: 0, max: 1.6, step: 0.05 },
} as const;

export const ACCENTS: Record<Accent, string> = {
  pink: "#ff5fa8",
  orange: "#ff7a1a",
  teal: "#14a3c4",
  violet: "#7a5cff",
};

export const ACCENT_LABELS: Record<Accent, string> = {
  pink: "Pink",
  orange: "Orange",
  teal: "Teal",
  violet: "Violet",
};

export type Tab = "deck" | "agent";

export function fmt(v: number): string {
  return v.toFixed(2);
}

export function fmtSfx(v: number): string {
  return v === 0 ? "Off" : v.toFixed(2);
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

type Range = { min: number; max: number; step: number };

function snapNumber(raw: string | null, range: Range, fallback: number): number {
  if (raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(range.max, Math.max(range.min, n));
  const snapped = range.min + Math.round((clamped - range.min) / range.step) * range.step;
  return Math.min(range.max, Math.max(range.min, round2(snapped)));
}

function isAccent(v: string | null): v is Accent {
  return v === "pink" || v === "orange" || v === "teal" || v === "violet";
}

function readTab(raw: string | null): Tab {
  return raw === "agent" ? "agent" : "deck";
}

function readTwos(raw: string | null): boolean {
  if (raw === null) return DEFAULT_LOOK.twos;
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return DEFAULT_LOOK.twos;
}

function readPalette(raw: string | null): Palette {
  return raw === "ink" ? "ink" : raw === "paper" ? "paper" : DEFAULT_LOOK.palette;
}

function readAccent(raw: string | null): Accent {
  return isAccent(raw) ? raw : DEFAULT_LOOK.accent;
}

function readSpeed(raw: string | null): Speed {
  if (raw === "0.25") return 0.25;
  if (raw === "0.5") return 0.5;
  return 1;
}

export function readHash(hash: string): { tab: Tab; look: Look } {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const p = new URLSearchParams(raw);

  const look: Look = {
    fx: snapNumber(p.get("fx"), RANGES.fx, DEFAULT_LOOK.fx),
    spring: snapNumber(p.get("k"), RANGES.spring, DEFAULT_LOOK.spring),
    sfx: snapNumber(p.get("sfx"), RANGES.sfx, DEFAULT_LOOK.sfx),
    twos: readTwos(p.get("twos")),
    palette: readPalette(p.get("pal")),
    accent: readAccent(p.get("acc")),
    speed: readSpeed(p.get("speed")),
  };

  return { tab: readTab(p.get("tab")), look };
}

export function writeHash(tab: Tab, look: Look): string {
  const p = new URLSearchParams();

  if (tab !== "deck") p.set("tab", tab);

  const fx = round2(look.fx);
  if (fx !== DEFAULT_LOOK.fx) p.set("fx", String(fx));

  const k = round2(look.spring);
  if (k !== DEFAULT_LOOK.spring) p.set("k", String(k));

  const sfx = round2(look.sfx);
  if (sfx !== DEFAULT_LOOK.sfx) p.set("sfx", String(sfx));

  if (look.twos !== DEFAULT_LOOK.twos) p.set("twos", look.twos ? "1" : "0");

  if (look.palette !== DEFAULT_LOOK.palette) p.set("pal", look.palette);

  if (look.accent !== DEFAULT_LOOK.accent) p.set("acc", look.accent);

  if (look.speed !== DEFAULT_LOOK.speed) p.set("speed", String(look.speed));

  const q = p.toString();
  return q ? `#${q}` : "";
}
