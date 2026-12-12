export type Mode = "ascii" | "flow";
export type SampleId = "meadow" | "wheat" | "hall";

export type Params = {
  mode: Mode;
  density: number;
  wind: number | null; // null = auto
  amp: number;
  drift: number;
  lean: number;
  light: number;
  glyph: number;
  weight: number;
  loop: number;
};

export const DEFAULTS: Params = {
  mode: "ascii",
  density: 1,
  wind: null,
  amp: 1,
  drift: 1,
  lean: 1,
  light: 130,
  glyph: 1,
  weight: 0,
  loop: 12,
};

export type NumKey =
  | "density"
  | "amp"
  | "drift"
  | "lean"
  | "light"
  | "glyph"
  | "weight"
  | "loop";

export const RANGES: Record<NumKey | "wind", { min: number; max: number; step: number }> = {
  density: { min: 0.25, max: 2, step: 0.05 },
  amp: { min: 0, max: 2.5, step: 0.05 },
  drift: { min: 0, max: 2, step: 0.05 },
  lean: { min: 0, max: 2, step: 0.05 },
  light: { min: 0, max: 359, step: 1 },
  glyph: { min: 1, max: 4, step: 1 },
  weight: { min: -1, max: 1, step: 0.05 },
  loop: { min: 4, max: 24, step: 1 },
  wind: { min: 0, max: 359, step: 1 },
};

export const LABELS: Record<NumKey | "wind" | "mode", string> = {
  density: "Density",
  wind: "Wind",
  amp: "Sway",
  drift: "Drift",
  lean: "Lean",
  light: "Sun",
  glyph: "Glyph size",
  weight: "Weight",
  loop: "Loop",
  mode: "Mode",
};

const NUM_KEYS: NumKey[] = [
  "density",
  "amp",
  "drift",
  "lean",
  "light",
  "glyph",
  "weight",
  "loop",
];

export function format(key: NumKey | "wind", v: number | null): string {
  if (v === null) return "Auto";

  if (key === "glyph") return `${Math.round(v)}×`;
  if (key === "loop") return `${Math.round(v)}\u00A0s`;
  if (key === "light" || key === "wind") return `${Math.round(v)}°`;

  if (key === "weight") {
    const n = Number(v);
    const abs = Math.abs(n).toFixed(2);
    if (n > 0) return `+${abs}`;
    if (n < 0) return `\u2212${abs}`;
    return "0.00";
  }

  return Number(v).toFixed(2);
}

export type PresetId = "default" | "breeze" | "gale" | "still" | "bold";

export const PRESETS: readonly {
  id: PresetId;
  label: string;
  values: Partial<Params>;
}[] = [
  { id: "default", label: "Default", values: {} },
  { id: "breeze", label: "Breeze", values: { amp: 0.6, drift: 0.6, lean: 0.5 } },
  {
    id: "gale",
    label: "Gale",
    values: { amp: 1.8, drift: 1.6, lean: 1.6, weight: 0.3 },
  },
  {
    id: "still",
    label: "Still",
    values: { amp: 0.25, drift: 0.3, lean: 0, density: 1.4 },
  },
  { id: "bold", label: "Bold", values: { glyph: 2, weight: 0.6 } },
];

export function applyPreset(p: Params, id: PresetId): Params {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error(`Unknown preset: ${id}`);
  return { ...DEFAULTS, mode: p.mode, loop: p.loop, ...preset.values };
}

export function matchPreset(p: Params): PresetId | null {
  for (const preset of PRESETS) {
    const candidate = applyPreset(p, preset.id);
    let matches = true;
    for (const key of [
      "density",
      "wind",
      "amp",
      "drift",
      "lean",
      "light",
      "glyph",
      "weight",
    ] as const) {
      if (key === "wind") {
        if (candidate.wind !== p.wind) {
          matches = false;
          break;
        }
      } else if (Math.abs(candidate[key] - p[key]) >= 1e-6) {
        matches = false;
        break;
      }
    }
    if (matches) return preset.id;
  }
  return null;
}

function clampNum(key: NumKey | "wind", value: number): number {
  const range = RANGES[key];
  const clamped = Math.min(range.max, Math.max(range.min, value));
  const snapped = Math.round(clamped / range.step) * range.step;
  return Number(Math.min(range.max, Math.max(range.min, snapped)).toFixed(4));
}

export function clampParams(p: Partial<Params>): Params {
  const out: Params = { ...DEFAULTS };

  for (const key of NUM_KEYS) {
    const v = p[key];
    if (v !== undefined) out[key] = clampNum(key, v);
  }

  if (p.wind !== undefined) {
    if (p.wind === null) {
      out.wind = null;
    } else {
      const wrapped = ((p.wind % 360) + 360) % 360;
      out.wind = clampNum("wind", wrapped);
    }
  }

  if (p.mode === "ascii" || p.mode === "flow") out.mode = p.mode;
  return out;
}

export function readParams(q: URLSearchParams): Params {
  const raw: Partial<Params> = {};

  const readNumber = (key: NumKey): number | undefined => {
    const s = q.get(key);
    if (s === null || s.trim() === "") return undefined;
    const n = Number(s);
    return Number.isFinite(n) ? n : undefined;
  };

  const density = readNumber("density");
  if (density !== undefined) raw.density = density;
  const amp = readNumber("amp");
  if (amp !== undefined) raw.amp = amp;
  const drift = readNumber("drift");
  if (drift !== undefined) raw.drift = drift;
  const lean = readNumber("lean");
  if (lean !== undefined) raw.lean = lean;
  const light = readNumber("light");
  if (light !== undefined) raw.light = light;
  const glyph = readNumber("glyph");
  if (glyph !== undefined) raw.glyph = glyph;
  const weight = readNumber("weight");
  if (weight !== undefined) raw.weight = weight;
  const loop = readNumber("loop");
  if (loop !== undefined) raw.loop = loop;

  const mode = q.get("mode");
  if (mode === "ascii" || mode === "flow") raw.mode = mode;

  const windRaw = q.get("wind");
  if (windRaw === "auto") {
    raw.wind = null;
  } else if (windRaw !== null) {
    const wind = Number(windRaw);
    if (Number.isFinite(wind)) raw.wind = wind;
  }

  return clampParams(raw);
}

export function writeParams(p: Params, q: URLSearchParams): void {
  const allKeys = [
    "mode",
    "density",
    "wind",
    "amp",
    "drift",
    "lean",
    "light",
    "glyph",
    "weight",
    "loop",
  ] as const;

  for (const key of allKeys) q.delete(key);

  if (p.mode !== DEFAULTS.mode) q.set("mode", p.mode);

  if (p.wind !== null) {
    if (p.wind !== DEFAULTS.wind) q.set("wind", String(Math.round(p.wind)));
  }

  for (const key of NUM_KEYS) {
    if (p[key] !== DEFAULTS[key]) {
      q.set(key, String(Number(p[key].toFixed(4))));
    }
  }
}

export const SAMPLES: readonly {
  id: SampleId;
  label: string;
  zh: string;
}[] = [
  { id: "meadow", label: "Meadow", zh: "草地" },
  { id: "wheat", label: "Wheat", zh: "麦浪" },
  { id: "hall", label: "Hall", zh: "展厅" },
];

export function readSample(q: URLSearchParams): SampleId {
  const id = q.get("sample");
  return id === "wheat" || id === "hall" ? id : "meadow";
}

export function writeSample(id: SampleId, q: URLSearchParams): void {
  if (id === "meadow") q.delete("sample");
  else q.set("sample", id);
}
