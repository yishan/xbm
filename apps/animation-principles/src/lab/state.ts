import type { PrincipleId } from "./guidance";
import { PRINCIPLES, paramDefaults } from "./guidance";

export type Mode = "principled" | "mechanical";
export type Screen = "lab" | "dashboard";

export type LabState = {
  screen: Screen;
  speed: number;
  modes: Record<PrincipleId, Mode>;
  values: Record<PrincipleId, Record<string, number>>;
  focus: PrincipleId | "";
};

const defaultModes = Object.fromEntries(PRINCIPLES.map((p) => [p.id, "principled"])) as Record<PrincipleId, Mode>;
const defaultValues = Object.fromEntries(PRINCIPLES.map((p) => [p.id, paramDefaults(p)])) as Record<
  PrincipleId,
  Record<string, number>
>;

export const DEFAULTS: LabState = {
  screen: "lab",
  speed: 1,
  modes: defaultModes,
  values: defaultValues,
  focus: "",
};

export const SPEEDS: readonly number[] = [0.25, 0.5, 1];

const PRINCIPLE_IDS: readonly PrincipleId[] = PRINCIPLES.map((p) => p.id);

function isPrincipleId(v: string): v is PrincipleId {
  return (PRINCIPLE_IDS as readonly string[]).includes(v);
}

function clampAndSnap(value: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  const steps = Math.round((clamped - min) / step);
  const decimals = (step.toString().split(".")[1]?.length) ?? 0;
  let snapped = min + steps * step;
  snapped = Number(snapped.toFixed(decimals));
  if (snapped < min) snapped = min;
  if (snapped > max) snapped = max;
  return snapped;
}

function formatNumber(value: number, step: number): string {
  const decimals = (step.toString().split(".")[1]?.length) ?? 0;
  return parseFloat(value.toFixed(decimals)).toString();
}

function isDefaultState(s: LabState): boolean {
  if (s.screen !== DEFAULTS.screen || s.speed !== DEFAULTS.speed || s.focus !== DEFAULTS.focus) return false;

  for (const id of PRINCIPLE_IDS) {
    if (s.modes[id] !== DEFAULTS.modes[id]) return false;
  }

  for (const p of PRINCIPLES) {
    const defaults = paramDefaults(p);
    const vals = s.values[p.id] ?? defaults;
    for (const param of p.params) {
      if (vals[param.key] !== defaults[param.key]) return false;
    }
  }

  return true;
}

export function parseHash(hash: string): LabState {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const qs = new URLSearchParams(raw);

  const result: LabState = {
    screen: DEFAULTS.screen,
    speed: DEFAULTS.speed,
    modes: { ...DEFAULTS.modes },
    values: Object.fromEntries(Object.entries(DEFAULTS.values).map(([id, vals]) => [id, { ...vals }])) as LabState["values"],
    focus: DEFAULTS.focus,
  };

  const screenParam = qs.get("s");
  if (screenParam === "d") {
    result.screen = "dashboard";
  }

  const speedParam = qs.get("x");
  if (speedParam !== null) {
    const parsed = parseFloat(speedParam);
    if (Number.isFinite(parsed) && (SPEEDS as readonly number[]).includes(parsed)) {
      result.speed = parsed;
    }
  }

  const focusParam = qs.get("f");
  if (focusParam !== null && isPrincipleId(focusParam)) {
    result.focus = focusParam;
  }

  const mechanicalParam = qs.get("m");
  if (mechanicalParam !== null && mechanicalParam.trim() !== "") {
    for (const rawId of mechanicalParam.split(",")) {
      const id = rawId.trim();
      if (isPrincipleId(id)) {
        result.modes[id] = "mechanical";
      }
    }
  }

  for (const [key, rawValue] of qs.entries()) {
    if (key === "s" || key === "x" || key === "f" || key === "m") continue;

    const dot = key.indexOf(".");
    if (dot === -1) continue;

    const idPart = key.slice(0, dot);
    const keyPart = key.slice(dot + 1);
    if (!isPrincipleId(idPart)) continue;

    const principle = PRINCIPLES.find((p) => p.id === idPart);
    if (!principle) continue;

    const param = principle.params.find((p) => p.key === keyPart);
    if (!param) continue;

    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) continue;

    result.values[idPart][keyPart] = clampAndSnap(parsed, param.min, param.max, param.step);
  }

  return result;
}

export function toHash(s: LabState): string {
  if (isDefaultState(s)) return "";

  const q = new URLSearchParams();

  if (s.screen === "dashboard") {
    q.set("s", "d");
  }

  if (s.speed !== DEFAULTS.speed) {
    q.set("x", formatNumber(s.speed, 0.25));
  }

  if (s.focus !== DEFAULTS.focus) {
    q.set("f", s.focus);
  }

  const mechanicalIds = PRINCIPLE_IDS.filter((id) => s.modes[id] === "mechanical");
  if (mechanicalIds.length > 0) {
    q.set("m", mechanicalIds.join(","));
  }

  for (const p of PRINCIPLES) {
    const defaults = paramDefaults(p);
    const vals = s.values[p.id] ?? defaults;
    for (const param of p.params) {
      const value = vals[param.key];
      const def = defaults[param.key];
      if (value !== def) {
        q.set(`${p.id}.${param.key}`, formatNumber(value, param.step));
      }
    }
  }

  const query = q.toString();
  return query ? `#${query}` : "";
}

export function withValue(s: LabState, id: PrincipleId, key: string, v: number): LabState {
  const principle = PRINCIPLES.find((p) => p.id === id);
  if (!principle) return { ...s };

  const param = principle.params.find((p) => p.key === key);
  if (!param) return { ...s };

  const nextValue = clampAndSnap(v, param.min, param.max, param.step);
  return {
    ...s,
    values: {
      ...s.values,
      [id]: {
        ...s.values[id],
        [key]: nextValue,
      },
    },
  };
}

export function withMode(s: LabState, id: PrincipleId, m: Mode): LabState {
  return {
    ...s,
    modes: {
      ...s.modes,
      [id]: m,
    },
  };
}

export function resetPrinciple(s: LabState, id: PrincipleId): LabState {
  const principle = PRINCIPLES.find((p) => p.id === id);
  if (!principle) return { ...s };

  return {
    ...s,
    modes: {
      ...s.modes,
      [id]: "principled",
    },
    values: {
      ...s.values,
      [id]: paramDefaults(principle),
    },
  };
}
