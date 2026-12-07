export type Source = "bottom" | "top" | "left" | "right" | "center";
export type Theme = "light" | "dark";

export type HeatProps = {
  colors: string[];
  backgroundColor: string;
  source: Source;
  tilt: number;
  spacing: number;
  spread: number;
  stretch: number;
  sharpness: number;
  heat: number;
  fill: number;
  haze: number;
  shimmer: number;
  speed: number;
  grain: number;
  fade: number;
  opacity: number;
  intro: boolean;
  mouseInteraction: boolean;
  mouseStrength: number;
  clickWave: boolean;
  paused: boolean;
  dpr: number;        // 0 = auto (component receives undefined)
  className: string;  // one of CLASS_OPTIONS ids
};

export type NumKey =
  | "tilt"
  | "spacing"
  | "spread"
  | "stretch"
  | "sharpness"
  | "heat"
  | "fill"
  | "haze"
  | "shimmer"
  | "speed"
  | "grain"
  | "fade"
  | "opacity"
  | "mouseStrength"
  | "dpr";

export type BoolKey = "intro" | "mouseInteraction" | "clickWave" | "paused";

export type NumParam = {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
};

const toFixed2 = (v: number) => v.toFixed(2);
const formatTilt = (v: number) => `${v.toFixed(0)}°`;
const formatSpeed = (v: number) => {
  if (v > 0) return `+${v.toFixed(2)}`;
  if (v < 0) return `−${Math.abs(v).toFixed(2)}`;
  return "0.00";
};
const formatDpr = (v: number) => (v === 0 ? "Auto" : `${v}×`);

export const LOOK_PARAMS: readonly NumParam[] = [
  { key: "tilt", label: "Tilt", min: -90, max: 90, step: 1, format: formatTilt },
  { key: "spacing", label: "Spacing", min: 0.4, max: 2.5, step: 0.05, format: toFixed2 },
  { key: "spread", label: "Spread", min: 0.3, max: 4, step: 0.05, format: toFixed2 },
  { key: "stretch", label: "Stretch", min: 0.5, max: 2, step: 0.01, format: toFixed2 },
  { key: "sharpness", label: "Sharpness", min: 0.3, max: 3, step: 0.05, format: toFixed2 },
  { key: "heat", label: "Heat", min: 0.3, max: 2, step: 0.05, format: toFixed2 },
  { key: "fill", label: "Fill", min: 0, max: 0.6, step: 0.01, format: toFixed2 },
  { key: "haze", label: "Haze", min: 0, max: 1, step: 0.01, format: toFixed2 },
  { key: "shimmer", label: "Shimmer", min: 0, max: 1.5, step: 0.05, format: toFixed2 },
  { key: "speed", label: "Speed", min: -2, max: 3, step: 0.05, format: formatSpeed },
] as const;

export const CANVAS_PARAMS: readonly NumParam[] = [
  { key: "grain", label: "Grain", min: 0, max: 0.5, step: 0.01, format: toFixed2 },
  { key: "fade", label: "Fade", min: 0, max: 1, step: 0.01, format: toFixed2 },
  { key: "opacity", label: "Opacity", min: 0, max: 1, step: 0.01, format: toFixed2 },
  { key: "dpr", label: "Pixel ratio", min: 0, max: 2, step: 0.25, format: formatDpr },
] as const;

export const MOUSE_STRENGTH: NumParam = {
  key: "mouseStrength",
  label: "Mouse strength",
  min: 0,
  max: 2,
  step: 0.05,
  format: toFixed2,
} as const;

export const NUM_PARAMS: readonly NumParam[] = [
  ...LOOK_PARAMS,
  ...CANVAS_PARAMS,
  MOUSE_STRENGTH,
] as const;

export const BOOL_LABELS: Record<BoolKey, string> = {
  intro: "Intro",
  mouseInteraction: "Mouse interaction",
  clickWave: "Click wave",
  paused: "Paused",
};

export const SOURCES: readonly { id: Source; label: string }[] = [
  { id: "bottom", label: "Bottom" },
  { id: "top", label: "Top" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "center", label: "Center" },
] as const;

export type PresetId = "classic" | "infrared" | "glacier" | "rings" | "mirage";

export const PRESETS: readonly { id: PresetId; label: string }[] = [
  { id: "classic", label: "Classic" },
  { id: "infrared", label: "Infrared" },
  { id: "glacier", label: "Glacier" },
  { id: "rings", label: "Rings" },
  { id: "mirage", label: "Mirage" },
] as const;

export const CLASS_OPTIONS: readonly { id: string; label: string }[] = [
  { id: "", label: "None" },
  { id: "mix-blend-multiply dark:mix-blend-screen", label: "mix-blend-multiply dark:mix-blend-screen" },
  { id: "blur-[2px]", label: "blur-[2px]" },
  { id: "saturate-150", label: "saturate-150" },
  { id: "hue-rotate-30", label: "hue-rotate-30" },
  { id: "invert dark:invert-0", label: "invert dark:invert-0" },
] as const;

export const UPSTREAM_DEFAULTS: HeatProps = {
  colors: ["#4a3a9c", "#8eb2ea", "#6e8c3c", "#d6f2ef", "#f2d48c"],
  backgroundColor: "transparent",
  source: "bottom",
  tilt: 0,
  spacing: 1,
  spread: 1,
  stretch: 1,
  sharpness: 1,
  heat: 1,
  fill: 0.3,
  haze: 0.25,
  shimmer: 0,
  speed: 1,
  grain: 0.25,
  fade: 0,
  opacity: 1,
  intro: true,
  mouseInteraction: true,
  mouseStrength: 1,
  clickWave: true,
  paused: false,
  dpr: 0,
  className: "",
};

type PresetPatch = Partial<HeatProps>;

const LIGHT_AIR = { fill: 0.15, haze: 0.15 };

const PRESET_LOOKS: Record<PresetId, PresetPatch> = {
  classic: {},
  infrared: {
    colors: ["#4a1424", "#b3302c", "#ef7a35", "#ffcf75", "#fff4dc"],
    sharpness: 1.15,
    shimmer: 0.5,
    speed: 0.8,
  },
  glacier: {
    colors: ["#1d2b6b", "#2f62c9", "#5fb0f0", "#c9ecff", "#ffffff"],
    source: "top",
    spacing: 0.85,
    spread: 1.5,
    speed: 0.6,
  },
  rings: {
    colors: ["#3f3f46", "#a1a1aa", "#fafafa"],
    source: "center",
    spacing: 1.1,
    spread: 4,
    stretch: 0.68,
    fill: 0,
    haze: 0,
  },
  mirage: {
    colors: ["#5a3b1f", "#b07a3c", "#e7c07a", "#fff1d0"],
    spacing: 0.6,
    stretch: 1.4,
    sharpness: 1.6,
    shimmer: 1,
    speed: 0.5,
  },
};

const LIGHT_SWAP: Record<PresetId, PresetPatch> = {
  classic: {
    colors: ["#dcd7fb", "#a9bdf3", "#6f8fe8", "#5b4bd1", "#f0a13a"],
    ...LIGHT_AIR,
  },
  infrared: {
    colors: ["#f8dcd2", "#f09a6c", "#dd5530", "#a32432", "#f0b13a"],
    ...LIGHT_AIR,
  },
  glacier: {
    colors: ["#dde7fb", "#93b6f0", "#4a7fdc", "#2453b8", "#13317f"],
    ...LIGHT_AIR,
  },
  rings: {
    colors: ["#e4e4e7", "#a1a1aa", "#27272a"],
  },
  mirage: {
    colors: ["#f3e4c8", "#d9a75e", "#a8662a", "#6b3b16"],
    ...LIGHT_AIR,
  },
};

export type PlayState = {
  preset: PresetId;
  overrides: Partial<HeatProps>;
};

export const DEFAULT_PLAY: PlayState = {
  preset: "classic",
  overrides: {},
};

const LOOK_KEYS = new Set<keyof HeatProps>([
  "colors",
  "source",
  "tilt",
  "spacing",
  "spread",
  "stretch",
  "sharpness",
  "heat",
  "fill",
  "haze",
  "shimmer",
  "speed",
]);

const BOOL_KEYS: readonly BoolKey[] = ["intro", "mouseInteraction", "clickWave", "paused"];

const NUM_KEY_SET = new Set<NumKey>(NUM_PARAMS.map((p) => p.key));
const BOOL_KEY_SET = new Set<BoolKey>(BOOL_KEYS);

function isNumKey(key: keyof HeatProps): key is NumKey {
  return NUM_KEY_SET.has(key as NumKey);
}

function isBoolKey(key: keyof HeatProps): key is BoolKey {
  return BOOL_KEY_SET.has(key as BoolKey);
}

function clonePropsFromSpreads(
  preset: PresetId,
  theme: Theme,
): HeatProps {
  const base = { ...UPSTREAM_DEFAULTS };
  const lookPatch = PRESET_LOOKS[preset];
  const lightPatch = theme === "light" ? LIGHT_SWAP[preset] : {};

  const merged: HeatProps = {
    ...base,
    ...lookPatch,
    ...lightPatch,
  };

  return {
    ...merged,
    colors: merged.colors ? [...merged.colors] : [],
  };
}

export function presetProps(preset: PresetId, theme: Theme): HeatProps {
  return clonePropsFromSpreads(preset, theme);
}

export function resolveProps(state: PlayState, theme: Theme): HeatProps {
  const resolved = presetProps(state.preset, theme);

  for (const key of Object.keys(state.overrides) as (keyof HeatProps)[]) {
    const value = state.overrides[key];
    if (value === undefined) continue;

    if (key === "colors" && Array.isArray(value)) {
      resolved.colors = [...value];
    } else {
      (resolved as Record<keyof HeatProps, HeatProps[keyof HeatProps]>)[key] = value;
    }
  }

  return resolved;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, index) => {
      const bItem = b[index];
      if (typeof item === "string" && typeof bItem === "string") {
        return item.toLowerCase() === bItem.toLowerCase();
      }
      return Object.is(item, bItem);
    });
  }
  return Object.is(a, b);
}

export function withValue<K extends keyof HeatProps>(
  state: PlayState,
  key: K,
  value: HeatProps[K],
  theme: Theme,
): PlayState {
  const defaultProps = presetProps(state.preset, theme);
  const defaultValue = defaultProps[key];

  const overrides = { ...state.overrides };
  if (valuesEqual(value, defaultValue)) {
    delete overrides[key];
  } else {
    overrides[key] = value;
  }

  return { ...state, overrides };
}

export function withPreset(preset: PresetId, state: PlayState): PlayState {
  const overrides: Partial<HeatProps> = {};

  for (const key of Object.keys(state.overrides) as (keyof HeatProps)[]) {
    if (!LOOK_KEYS.has(key)) {
      const value = state.overrides[key];
      if (value === undefined) continue;
      (overrides as Record<keyof HeatProps, HeatProps[keyof HeatProps]>)[key] = value;
    }
  }

  return { preset, overrides };
}

export function isDefault(state: PlayState): boolean {
  return state.preset === "classic" && Object.keys(state.overrides).length === 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snapToStep(value: number, min: number, step: number): number {
  const scaled = Math.round((value - min) / step);
  return Number((min + scaled * step).toFixed(10));
}

function shortNumber(value: number): string {
  if (Object.is(value, -0)) value = 0;
  return Number(value.toFixed(10)).toString();
}

function isValidHexSegment(segment: string): boolean {
  return /^[0-9a-fA-F]{3}$/.test(segment) || /^[0-9a-fA-F]{6}$/.test(segment);
}

function parseHexSegments(raw: string): string[] | null {
  const parts = raw.split("-");
  if (parts.length < 1 || parts.length > 8) return null;
  if (!parts.every(isValidHexSegment)) return null;
  return parts.map((part) => `#${part.toLowerCase()}`);
}

export function readPlay(params: URLSearchParams): PlayState {
  const overrides: Partial<HeatProps> = {};

  const presetRaw = params.get("preset");
  const preset = PRESETS.some((p) => p.id === presetRaw)
    ? (presetRaw as PresetId)
    : "classic";

  for (const param of NUM_PARAMS) {
    const raw = params.get(param.key);
    if (raw === null || raw.trim() === "") continue;
    const number = Number(raw);
    if (!Number.isFinite(number)) continue;

    const clamped = clamp(number, param.min, param.max);
    const stepped = snapToStep(clamped, param.min, param.step);
    overrides[param.key] = stepped;
  }

  for (const key of BOOL_KEYS) {
    const raw = params.get(key);
    if (raw === "1") overrides[key] = true;
    else if (raw === "0") overrides[key] = false;
  }

  const sourceRaw = params.get("source");
  if (sourceRaw !== null && sourceRaw.trim() !== "") {
    const source = SOURCES.find((s) => s.id === sourceRaw);
    if (source) {
      const defaultSource = presetProps(preset, "dark").source;
      if (source.id !== defaultSource) {
        overrides.source = source.id;
      }
    }
  }

  const colorsRaw = params.get("colors");
  if (colorsRaw !== null && colorsRaw.trim() !== "") {
    const colors = parseHexSegments(colorsRaw);
    if (colors) overrides.colors = colors;
  }

  const bgRaw = params.get("bg");
  if (bgRaw !== null && bgRaw.trim() !== "") {
    if (bgRaw.toLowerCase() === "transparent") {
      overrides.backgroundColor = "transparent";
    } else if (isValidHexSegment(bgRaw)) {
      overrides.backgroundColor = `#${bgRaw.toLowerCase()}`;
    }
  }

  const classRaw = params.get("class");
  if (classRaw !== null && classRaw.trim() !== "") {
    const index = Number(classRaw);
    if (
      Number.isInteger(index) &&
      index >= 0 &&
      index < CLASS_OPTIONS.length &&
      index !== 0
    ) {
      overrides.className = CLASS_OPTIONS[index].id;
    }
  }

  return { preset, overrides };
}

export function writePlay(state: PlayState, params: URLSearchParams): void {
  const ownedKeys = [
    "preset",
    "colors",
    "bg",
    "class",
    "source",
    ...NUM_PARAMS.map((p) => p.key),
    ...BOOL_KEYS,
  ];

  for (const key of ownedKeys) params.delete(key);

  if (state.preset !== "classic") {
    params.set("preset", state.preset);
  }

  for (const key of Object.keys(state.overrides) as (keyof HeatProps)[]) {
    const value = state.overrides[key];
    if (value === undefined) continue;

    if (key === "colors" && Array.isArray(value)) {
      const colorHash = value.map((color) => color.replace("#", "").toLowerCase()).join("-");
      params.set("colors", colorHash);
      continue;
    }

    if (key === "backgroundColor") {
      const bg = value as string;
      params.set(
        "bg",
        bg.toLowerCase() === "transparent" ? "transparent" : bg.replace("#", "").toLowerCase(),
      );
      continue;
    }

    if (key === "className") {
      const cls = value as string;
      const index = CLASS_OPTIONS.findIndex((option) => option.id === cls);
      if (index >= 0) params.set("class", String(index));
      continue;
    }

    if (key === "source") {
      const source = value as Source;
      params.set("source", source);
      continue;
    }

    if (isNumKey(key)) {
      params.set(key, shortNumber(value as number));
      continue;
    }

    if (isBoolKey(key)) {
      params.set(key, (value as boolean) ? "1" : "0");
    }
  }
}

function randomInRange(
  min: number,
  max: number,
  step: number,
  rand: () => number,
): number {
  const count = Math.round((max - min) / step);
  const index = Math.floor(rand() * (count + 1));
  return snapToStep(min + index * step, min, step);
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function generateColors(theme: Theme, rand: () => number): string[] {
  const stopCount = 3 + Math.floor(rand() * 4); // 3..6
  const startHue = rand() * 360;
  const hueArc = 60 + rand() * 101; // 60..160
  const saturation = 0.6 + rand() * 0.35;

  const lightnessStart = theme === "dark" ? 0.18 : 0.82;
  const lightnessEnd = theme === "dark" ? 0.85 : 0.12;

  return Array.from({ length: stopCount }, (_, index) => {
    const fraction = stopCount === 1 ? 0 : index / (stopCount - 1);
    const hue = (startHue + hueArc * fraction) % 360;
    const lightness = lightnessStart + (lightnessEnd - lightnessStart) * fraction;
    return hslToHex(hue, saturation, lightness);
  });
}

const PROP_ORDER: readonly (keyof HeatProps)[] = [
  "colors",
  "backgroundColor",
  "source",
  "tilt",
  "spacing",
  "spread",
  "stretch",
  "sharpness",
  "heat",
  "fill",
  "haze",
  "shimmer",
  "speed",
  "grain",
  "fade",
  "opacity",
  "intro",
  "mouseInteraction",
  "mouseStrength",
  "clickWave",
  "paused",
  "dpr",
  "className",
];

export function toJsx(props: HeatProps): string {
  const lines: string[] = [];

  for (const key of PROP_ORDER) {
    const value = props[key];
    const defaultValue = UPSTREAM_DEFAULTS[key];

    if (!valuesEqual(value, defaultValue)) {
      if (Array.isArray(value)) {
        if (key === "colors") {
          const colors = value.map((color) => `"${color}"`).join(", ");
          lines.push(`  colors={[${colors}]}`);
        }
        continue;
      }

      if (typeof value === "string") {
        lines.push(`  ${key}="${value}"`);
        continue;
      }

      if (typeof value === "number") {
        if (key === "dpr" && value === 0) continue;
        lines.push(`  ${key}={${shortNumber(value)}}`);
        continue;
      }

      if (typeof value === "boolean") {
        lines.push(`  ${key}={${value ? "true" : "false"}}`);
      }
    }
  }

  if (lines.length === 0) return "<Heatwave />";
  return `<Heatwave\n${lines.join("\n")}\n/>`;
}

export function shuffle(
  state: PlayState,
  theme: Theme,
  rand: () => number = Math.random,
): PlayState {
  const overrides: Partial<HeatProps> = {};

  for (const key of Object.keys(state.overrides) as (keyof HeatProps)[]) {
    if (!LOOK_KEYS.has(key)) {
      const value = state.overrides[key];
      if (value === undefined) continue;
      (overrides as Record<keyof HeatProps, HeatProps[keyof HeatProps]>)[key] = value;
    }
  }

  for (const param of LOOK_PARAMS) {
    overrides[param.key] = randomInRange(param.min, param.max, param.step, rand);
  }

  const sourceIndex = Math.floor(rand() * SOURCES.length);
  overrides.source = SOURCES[sourceIndex].id;
  overrides.colors = generateColors(theme, rand);

  return { preset: state.preset, overrides };
}
