export type PrincipleId =
  | "squash"
  | "anticipation"
  | "staging"
  | "pose"
  | "overlap"
  | "slowinout"
  | "arc"
  | "secondary"
  | "timing"
  | "exaggeration"
  | "solid"
  | "appeal";

export type Param = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  def: number;
  unit: "%" | "ms" | "px" | "x" | "°" | "";
  mechanical: number;
};

export type Principle = {
  id: PrincipleId;
  n: number;
  name: string;
  quote: string;
  source: string;
  params: Param[];
};

export const EASE: {
  standard: [number, number, number, number];
  enter: [number, number, number, number];
  exit: [number, number, number, number];
  overshoot: [number, number, number, number];
} = {
  standard: [0.4, 0, 0.2, 1],
  enter: [0, 0, 0.2, 1],
  exit: [0.4, 0, 1, 1],
  overshoot: [0.34, 1.56, 0.64, 1],
};

export const DATAVIZ: {
  entryMs: number;
  staggerMs: number;
  updateMs: number;
  lineDrawMs: number;
  cascadeMs: number;
  hoverMs: number;
} = {
  entryMs: 400,
  staggerMs: 60,
  updateMs: 300,
  lineDrawMs: 600,
  cascadeMs: 650,
  hoverMs: 120,
};

export const PRINCIPLES: readonly Principle[] = [
  {
    id: "squash",
    n: 1,
    name: "Squash & stretch",
    quote: "Start with 10% deformation for energetic motions, 2-3% for subtle polish.",
    source: "skills/11-by-principle-focus/squash-stretch-mastery",
    params: [
      { key: "amount", label: "Amount", min: 0, max: 30, step: 1, def: 10, unit: "%", mechanical: 0 },
      { key: "duration", label: "Duration", min: 200, max: 900, step: 10, def: 520, unit: "ms", mechanical: 520 },
    ],
  },
  {
    id: "anticipation",
    n: 2,
    name: "Anticipation",
    quote: "Scale anticipation duration to 30-50% of the main action.",
    source: "skills/11-by-principle-focus/anticipation-mastery",
    params: [
      { key: "windup", label: "Windup", min: 0, max: 50, step: 5, def: 40, unit: "%", mechanical: 0 },
      { key: "offset", label: "Offset", min: 0, max: 24, step: 1, def: 8, unit: "px", mechanical: 0 },
    ],
  },
  {
    id: "staging",
    n: 3,
    name: "Staging",
    quote: "Every frame should have exactly one primary point of interest.",
    source: "skills/11-by-principle-focus/staging-mastery",
    params: [
      { key: "dim", label: "Dim others", min: 0, max: 80, step: 5, def: 60, unit: "%", mechanical: 0 },
      { key: "focusScale", label: "Focus scale", min: 1, max: 1.2, step: 0.01, def: 1.08, unit: "x", mechanical: 1 },
    ],
  },
  {
    id: "pose",
    n: 4,
    name: "Straight ahead & pose to pose",
    quote: "Structure provides clarity; spontaneity provides life.",
    source: "skills/11-by-principle-focus/straight-ahead-vs-pose-to-pose",
    params: [
      { key: "stiffness", label: "Stiffness", min: 100, max: 600, step: 10, def: 260, unit: "", mechanical: 600 },
      { key: "damping", label: "Damping", min: 8, max: 40, step: 1, def: 14, unit: "", mechanical: 40 },
    ],
  },
  {
    id: "overlap",
    n: 5,
    name: "Follow through & overlap",
    quote: "Nothing stops all at once.",
    source: "skills/11-by-principle-focus/follow-through-overlap-mastery",
    params: [
      { key: "delayPerLevel", label: "Delay per level", min: 0, max: 200, step: 5, def: 120, unit: "ms", mechanical: 0 },
      { key: "settle", label: "Settle overshoot", min: 0, max: 20, step: 1, def: 8, unit: "%", mechanical: 0 },
    ],
  },
  {
    id: "slowinout",
    n: 6,
    name: "Slow in & slow out",
    quote: "Ease out feels faster than ease in at identical durations.",
    source: "skills/11-by-principle-focus/slow-in-slow-out-mastery",
    params: [
      { key: "curve", label: "Curve", min: 0, max: 3, step: 1, def: 1, unit: "", mechanical: -1 },
      { key: "duration", label: "Duration", min: 150, max: 800, step: 10, def: 400, unit: "ms", mechanical: 400 },
    ],
  },
  {
    id: "arc",
    n: 7,
    name: "Arc",
    quote: "Default arc height: 10-20% of travel distance for subtle organic feel",
    source: "skills/11-by-principle-focus/arc-mastery",
    params: [
      { key: "height", label: "Height", min: 0, max: 50, step: 1, def: 20, unit: "%", mechanical: 0 },
      { key: "duration", label: "Duration", min: 300, max: 1200, step: 10, def: 700, unit: "ms", mechanical: 700 },
    ],
  },
  {
    id: "secondary",
    n: 8,
    name: "Secondary action",
    quote: "Secondary action must never compete with primary action.",
    source: "skills/11-by-principle-focus/secondary-action-mastery",
    params: [
      { key: "amplitude", label: "Amplitude", min: 0, max: 70, step: 5, def: 30, unit: "%", mechanical: 0 },
      { key: "lag", label: "Lag", min: 0, max: 200, step: 10, def: 80, unit: "ms", mechanical: 0 },
    ],
  },
  {
    id: "timing",
    n: 9,
    name: "Timing",
    quote: "Heavy objects start slow, stop slow.",
    source: "skills/11-by-principle-focus/timing-mastery",
    params: [
      { key: "baseMs", label: "Base ms", min: 100, max: 600, step: 10, def: 200, unit: "ms", mechanical: 200 },
      { key: "mass", label: "Mass", min: 0.5, max: 2, step: 0.1, def: 1.5, unit: "x", mechanical: 1 },
    ],
  },
  {
    id: "exaggeration",
    n: 10,
    name: "Exaggeration",
    quote: "Push motion until it's clearly too much, then pull back 20%.",
    source: "skills/11-by-principle-focus/exaggeration-mastery",
    params: [
      { key: "push", label: "Push", min: 1, max: 2, step: 0.05, def: 1.3, unit: "x", mechanical: 1 },
      { key: "pullBack", label: "Pull back", min: 0, max: 40, step: 5, def: 20, unit: "%", mechanical: 0 },
    ],
  },
  {
    id: "solid",
    n: 11,
    name: "Solid drawing",
    quote: "Objects must maintain consistent volume and proportions throughout motion.",
    source: "skills/11-by-principle-focus/solid-drawing-mastery",
    params: [
      { key: "perspective", label: "Perspective", min: 300, max: 1600, step: 50, def: 800, unit: "px", mechanical: 0 },
      { key: "volumeKeep", label: "Volume keep", min: 0, max: 100, step: 10, def: 100, unit: "%", mechanical: 0 },
    ],
  },
  {
    id: "appeal",
    n: 12,
    name: "Appeal",
    quote: "Appeal means compelling, not beautiful.",
    source: "skills/11-by-principle-focus/appeal-mastery",
    params: [
      { key: "consistency", label: "Consistency", min: 0, max: 100, step: 10, def: 100, unit: "%", mechanical: 0 },
      { key: "polish", label: "Polish", min: 0, max: 100, step: 10, def: 100, unit: "%", mechanical: 0 },
    ],
  },
];

export function principleById(id: PrincipleId): Principle {
  return PRINCIPLES.find((p) => p.id === id) as Principle;
}

export function paramDefaults(p: Principle): Record<string, number> {
  return Object.fromEntries(p.params.map((param) => [param.key, param.def])) as Record<string, number>;
}
