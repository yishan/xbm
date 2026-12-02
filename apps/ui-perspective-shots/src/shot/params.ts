import { clamp } from "./engine";
export type ParamKey =
  | "tilt"
  | "rotation"
  | "focal"
  | "aperture"
  | "falloff"
  | "grain"
  | "drift";

export type Param = {
  key: ParamKey;
  label: string;
  min: number;
  max: number;
  step: number;
  def: number;
  format: (v: number) => string;
};

export const APERTURES: readonly number[] = [
  1.4,
  2,
  2.8,
  4,
  5.6,
  8,
  11,
  16,
];

export function blurScale(apertureIndex: number): number {
  return 2.8 / APERTURES[apertureIndex];
}

export const PARAMS: readonly Param[] = [
  {
    key: "tilt",
    label: "Tilt",
    min: 40,
    max: 66,
    step: 1,
    def: 53,
    format: (v) => `${v}°`,
  },
  {
    key: "rotation",
    label: "Rotation",
    min: -80,
    max: 0,
    step: 1,
    def: -58,
    format: (v) => `${v}°`.replace(/-/g, "−"),
  },
  {
    key: "focal",
    label: "Focal length",
    min: 900,
    max: 2400,
    step: 50,
    def: 1550,
    format: (v) => `${v}`,
  },
  {
    key: "aperture",
    label: "Aperture",
    min: 0,
    max: 7,
    step: 1,
    def: 2,
    format: (v) => `f/${APERTURES[v]}`,
  },
  {
    key: "falloff",
    label: "Light falloff",
    min: 0,
    max: 80,
    step: 1,
    def: 42,
    format: (v) => `${v}%`,
  },
  {
    key: "grain",
    label: "Grain",
    min: 0,
    max: 10,
    step: 0.5,
    def: 2.5,
    format: (v) => `${v}%`,
  },
  {
    key: "drift",
    label: "Drift",
    min: 0,
    max: 12.5,
    step: 0.5,
    def: 5,
    format: (v) => `${v}%/s`,
  },
];

export type PresetId = "standard" | "columns" | "ticker";

export type Preset = {
  id: PresetId;
  label: string;
  tilt: number;
  rotation: number;
  dz: number;
  band: number;
  r1: number;
  r2: number;
  b1: number;
  b2: number;
};

export const PRESETS: readonly Preset[] = [
  {
    id: "standard",
    label: "Standard",
    tilt: 53,
    rotation: -58,
    dz: 600,
    band: 230,
    r1: 600,
    r2: 1250,
    b1: 2.2,
    b2: 6.5,
  },
  {
    id: "columns",
    label: "Columns",
    tilt: 59,
    rotation: -6,
    dz: 900,
    band: 140,
    r1: 600,
    r2: 1200,
    b1: 2.7,
    b2: 7.8,
  },
  {
    id: "ticker",
    label: "Ticker",
    tilt: 63,
    rotation: -12,
    dz: 900,
    band: 130,
    r1: 600,
    r2: 1200,
    b1: 2.7,
    b2: 7.8,
  },
];

export type SubjectId =
  | "board"
  | "tuffui"
  | "monohud"
  | "animation-principles"
  | "tanstack-charts"
  | "ui-sdk"
  | "agent-status";

export const SUBJECTS: readonly { id: SubjectId; label: string }[] = [
  { id: "board", label: "需求收件看板" },
  { id: "tuffui", label: "TUFFUI" },
  { id: "monohud", label: "Monohud" },
  { id: "animation-principles", label: "Animation Principles" },
  { id: "tanstack-charts", label: "TanStack Charts" },
  { id: "ui-sdk", label: "UI SDK" },
  { id: "agent-status", label: "Agent Status" },
];

export type ShotState = {
  subject: SubjectId;
  preset: PresetId;
  values: Record<ParamKey, number>;
};

export const DEFAULTS: ShotState = {
  subject: "board",
  preset: "standard",
  values: Object.fromEntries(
    PARAMS.map((p) => [p.key, p.def]),
  ) as Record<ParamKey, number>,
};

export function withPreset(s: ShotState, id: PresetId): ShotState {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return s;

  return {
    ...s,
    preset: id,
    values: {
      ...s.values,
      tilt: preset.tilt,
      rotation: preset.rotation,
    },
  };
}

export function withValue(
  s: ShotState,
  key: ParamKey,
  v: number,
): ShotState {
  const param = PARAMS.find((p) => p.key === key);
  if (!param) return s;

  const clamped = clamp(v, param.min, param.max);
  const snapped =
    param.min + Math.round((clamped - param.min) / param.step) * param.step;
  const snappedRounded = Number(snapped.toFixed(10));

  return {
    ...s,
    values: {
      ...s.values,
      [key]: snappedRounded,
    },
  };
}

export function effectiveDefaults(preset: PresetId): Record<ParamKey, number> {
  const p = PRESETS.find((entry) => entry.id === preset) ?? PRESETS[0]!;
  return {
    ...DEFAULTS.values,
    tilt: p.tilt,
    rotation: p.rotation,
  };
}

export function parseHash(hash: string): ShotState {
  let state: ShotState = {
    ...DEFAULTS,
    values: { ...DEFAULTS.values },
  };

  const query = hash.startsWith("#") ? hash.slice(1) : hash;
  const params = new URLSearchParams(query);

  const subject = params.get("s");
  if (
    subject &&
    SUBJECTS.some((entry) => entry.id === subject)
  ) {
    state = { ...state, subject: subject as SubjectId };
  }

  const preset = params.get("v");
  if (preset && PRESETS.some((entry) => entry.id === preset)) {
    state = withPreset(state, preset as PresetId);
  }

  for (const param of PARAMS) {
    const raw = params.get(param.key);
    if (raw !== null) {
      const num = Number(raw);
      if (Number.isFinite(num)) {
        state = withValue(state, param.key, num);
      }
    }
  }

  return state;
}

export function toHash(s: ShotState): string {
  const sameSubject = s.subject === DEFAULTS.subject;
  const samePreset = s.preset === DEFAULTS.preset;
  const sameValues = PARAMS.every(
    (p) => s.values[p.key] === DEFAULTS.values[p.key],
  );

  if (sameSubject && samePreset && sameValues) return "";

  const defaults = effectiveDefaults(s.preset);
  const params = new URLSearchParams();

  if (!sameSubject) params.set("s", s.subject);
  if (!samePreset) params.set("v", s.preset);

  for (const p of PARAMS) {
    if (s.values[p.key] !== defaults[p.key]) {
      params.set(p.key, String(s.values[p.key]));
    }
  }

  return `#${params.toString()}`;
}
