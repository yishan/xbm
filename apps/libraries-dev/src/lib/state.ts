/**
 * Effect parameter model + URL-hash state for Libraries.dev.
 * Everything here is plain, serialisable data; the upstream union values mirror
 * the props documented in GUIDANCE.md.
 */

export type Tab = "deck" | "agent";

export type EffectId = "beam" | "orb" | "avatar" | "gooey" | "voice" | "metal" | "image";

export const EFFECTS: readonly { id: EffectId; label: string }[] = [
  { id: "beam", label: "Border beam" },
  { id: "orb", label: "Thinking orb" },
  { id: "avatar", label: "Bot avatar" },
  { id: "gooey", label: "Liquid gooey" },
  { id: "voice", label: "Voice glow" },
  { id: "metal", label: "Metal" },
  { id: "image", label: "Image" },
];

/* ---------------------------------------------------------------- unions -- */

export type BeamSize = "sm" | "md" | "line" | "pulse-outside" | "pulse-inner";
export const BEAM_SIZES: readonly BeamSize[] = ["sm", "md", "line", "pulse-outside", "pulse-inner"];

export type ColorVariant = "colorful" | "mono" | "ocean" | "sunset" | "forest" | "candy" | "ice" | "gold";
export const COLOR_VARIANTS: readonly ColorVariant[] = [
  "colorful",
  "mono",
  "ocean",
  "sunset",
  "forest",
  "candy",
  "ice",
  "gold",
];

export type OrbState =
  | "working"
  | "searching"
  | "solving"
  | "listening"
  | "connecting"
  | "weaving"
  | "composing"
  | "breathing"
  | "shaping";
export const ORB_STATES: readonly OrbState[] = [
  "working",
  "searching",
  "solving",
  "listening",
  "connecting",
  "weaving",
  "composing",
  "breathing",
  "shaping",
];
export type OrbSize = 64 | 32 | 20;
export const ORB_SIZES: readonly OrbSize[] = [64, 32, 20];

export type AvatarType =
  | "clover"
  | "flower"
  | "triangle"
  | "square"
  | "blob"
  | "ghost"
  | "circle"
  | "drop"
  | "star"
  | "droid"
  | "mech"
  | "alien"
  | "hexagon"
  | "cat"
  | "cloud"
  | "pill"
  | "pebble"
  | "puddle";
export const AVATAR_TYPES: readonly AvatarType[] = [
  "clover",
  "flower",
  "triangle",
  "square",
  "blob",
  "ghost",
  "circle",
  "drop",
  "star",
  "droid",
  "mech",
  "alien",
  "hexagon",
  "cat",
  "cloud",
  "pill",
  "pebble",
  "puddle",
];
export type AvatarState = "default" | "working" | "sleeping";
export const AVATAR_STATES: readonly AvatarState[] = ["default", "working", "sleeping"];
export type AvatarFace = "eyes" | "mouth";
export const AVATAR_FACES: readonly AvatarFace[] = ["eyes", "mouth"];
export type AvatarShading = "crisp" | "smooth" | "plastic" | "flat" | "fabric";
export const AVATAR_SHADINGS: readonly AvatarShading[] = ["crisp", "smooth", "plastic", "flat", "fabric"];
export type AvatarHat = "none" | "beret" | "beanie" | "party" | "crown";
export const AVATAR_HATS: readonly AvatarHat[] = ["none", "beret", "beanie", "party", "crown"];
export type AvatarGlasses = "none" | "round" | "square" | "shades";
export const AVATAR_GLASSES: readonly AvatarGlasses[] = ["none", "round", "square", "shades"];

export type GooeyEffect = "morph" | "move";
export const GOOEY_EFFECTS: readonly GooeyEffect[] = ["morph", "move"];

export type VoiceType = "default" | "pill" | "mobile";
export const VOICE_TYPES: readonly VoiceType[] = ["default", "pill", "mobile"];
export type VoiceLook = "glow" | "dither";
export const VOICE_LOOKS: readonly VoiceLook[] = ["glow", "dither"];

export type MetalVariant = "button" | "circle";
export const METAL_VARIANTS: readonly MetalVariant[] = ["button", "circle"];
export type MetalPreset = "chromatic" | "silver" | "gold";
export const METAL_PRESETS: readonly MetalPreset[] = ["chromatic", "silver", "gold"];

export type ImagePreset = "pixels-organic" | "pixels-mechanic" | "sweep-gradient";
export const IMAGE_PRESETS: readonly ImagePreset[] = ["pixels-organic", "pixels-mechanic", "sweep-gradient"];
export type ImageCover = "dusk" | "tide" | "moss" | "all";
export const IMAGE_COVERS: readonly ImageCover[] = ["dusk", "tide", "moss", "all"];

/* -------------------------------------------------------------- params ---- */

export type BeamParams = {
  size: BeamSize;
  color: ColorVariant;
  speed: number;
  strength: number;
  brightness: number;
  glowSize: number;
  active: boolean;
};

export type OrbParams = {
  state: OrbState;
  size: OrbSize;
  speed: number;
  color: string;
  dots: number;
};

export type AvatarParams = {
  type: AvatarType;
  state: AvatarState;
  face: AvatarFace;
  shading: AvatarShading;
  color: string;
  speed: number;
  hat: AvatarHat;
  glasses: AvatarGlasses;
  headphones: boolean;
  follow: boolean;
};

export type GooeyParams = {
  effect: GooeyEffect;
  blur: number;
  fill: string;
  speed: number;
  bounce: number;
  open: boolean;
};

export type VoiceParams = {
  type: VoiceType;
  look: VoiceLook;
  color: ColorVariant;
  level: number;
  live: boolean;
  strength: number;
  reach: number;
};

export type MetalParams = {
  variant: MetalVariant;
  preset: MetalPreset;
  strength: number;
  glowGain: number;
  orbit: boolean;
};

export type ImageParams = {
  preset: ImagePreset;
  cover: ImageCover;
  strength: number;
  pixelScale: number;
  auto: boolean;
};

const BEAM_DEFAULTS: BeamParams = {
  size: "md",
  color: "colorful",
  speed: 1,
  strength: 1,
  brightness: 1.3,
  glowSize: 1,
  active: true,
};

const ORB_DEFAULTS: OrbParams = {
  state: "working",
  size: 64,
  speed: 1,
  color: "",
  dots: 1,
};

const AVATAR_DEFAULTS: AvatarParams = {
  type: "clover",
  state: "default",
  face: "eyes",
  shading: "smooth",
  color: "",
  speed: 1,
  hat: "none",
  glasses: "none",
  headphones: false,
  follow: true,
};

const GOOEY_DEFAULTS: GooeyParams = {
  effect: "morph",
  blur: 8,
  fill: "",
  speed: 1,
  bounce: 0.2,
  open: false,
};

const VOICE_DEFAULTS: VoiceParams = {
  type: "default",
  look: "glow",
  color: "colorful",
  level: 0.6,
  live: true,
  strength: 1,
  reach: 1,
};

const METAL_DEFAULTS: MetalParams = {
  variant: "button",
  preset: "chromatic",
  strength: 1,
  glowGain: 1,
  orbit: false,
};

const IMAGE_DEFAULTS: ImageParams = {
  preset: "pixels-organic",
  cover: "all",
  strength: 1,
  pixelScale: 1,
  auto: true,
};

export type DeckState = {
  beam: BeamParams;
  orb: OrbParams;
  avatar: AvatarParams;
  gooey: GooeyParams;
  voice: VoiceParams;
  metal: MetalParams;
  image: ImageParams;
};

export type AppState = {
  tab: Tab;
  /** Which effect the deck is showing. */
  effect: EffectId;
  deck: DeckState;
  /** Agent 控制台: 特效 ("fx") or 原版 ("plain"). */
  mode: "fx" | "plain";
};

export const DEFAULT_STATE: AppState = {
  tab: "deck",
  effect: "beam",
  deck: {
    beam: BEAM_DEFAULTS,
    orb: ORB_DEFAULTS,
    avatar: AVATAR_DEFAULTS,
    gooey: GOOEY_DEFAULTS,
    voice: VOICE_DEFAULTS,
    metal: METAL_DEFAULTS,
    image: IMAGE_DEFAULTS,
  },
  mode: "fx",
};

/* --------------------------------------------------------------- schema --- */

type FieldKind =
  | { kind: "enum"; values: readonly string[] }
  | { kind: "number"; min: number; max: number; snap?: readonly number[] }
  | { kind: "bool" }
  | { kind: "string"; maxLength: number };

function enumKind(values: readonly string[]): FieldKind {
  return { kind: "enum", values };
}

function numKind(min: number, max: number, snap?: readonly number[]): FieldKind {
  return snap ? { kind: "number", min, max, snap } : { kind: "number", min, max };
}

function stringKind(maxLength: number): FieldKind {
  return { kind: "string", maxLength };
}

/** Per effect: param field name -> validation rule. Field name doubles as hash key. */
const SCHEMA: Record<EffectId, Record<string, FieldKind>> = {
  beam: {
    size: enumKind(BEAM_SIZES),
    color: enumKind(COLOR_VARIANTS),
    speed: numKind(0.25, 3),
    strength: numKind(0, 1),
    brightness: numKind(0.5, 2.5),
    glowSize: numKind(0.3, 2.5),
    active: { kind: "bool" },
  },
  orb: {
    state: enumKind(ORB_STATES),
    size: numKind(20, 64, ORB_SIZES),
    speed: numKind(0.25, 3),
    color: stringKind(32),
    dots: numKind(0.3, 2),
  },
  avatar: {
    type: enumKind(AVATAR_TYPES),
    state: enumKind(AVATAR_STATES),
    face: enumKind(AVATAR_FACES),
    shading: enumKind(AVATAR_SHADINGS),
    color: stringKind(32),
    speed: numKind(0.25, 3),
    hat: enumKind(AVATAR_HATS),
    glasses: enumKind(AVATAR_GLASSES),
    headphones: { kind: "bool" },
    follow: { kind: "bool" },
  },
  gooey: {
    effect: enumKind(GOOEY_EFFECTS),
    blur: numKind(2, 20),
    fill: stringKind(32),
    speed: numKind(0.25, 3),
    bounce: numKind(0, 0.6),
    open: { kind: "bool" },
  },
  voice: {
    type: enumKind(VOICE_TYPES),
    look: enumKind(VOICE_LOOKS),
    color: enumKind(COLOR_VARIANTS),
    level: numKind(0, 1),
    live: { kind: "bool" },
    strength: numKind(0, 1.5),
    reach: numKind(0.25, 3),
  },
  metal: {
    variant: enumKind(METAL_VARIANTS),
    preset: enumKind(METAL_PRESETS),
    strength: numKind(0, 2),
    glowGain: numKind(0, 3),
    orbit: { kind: "bool" },
  },
  image: {
    preset: enumKind(IMAGE_PRESETS),
    cover: enumKind(IMAGE_COVERS),
    strength: numKind(0, 1),
    pixelScale: numKind(0.5, 3),
    auto: { kind: "bool" },
  },
};

function clamp(n: number, min: number, max: number): number {
  return n < min ? min : n > max ? max : n;
}

function deckRow(deck: DeckState, id: EffectId): Record<string, unknown> {
  return deck[id] as unknown as Record<string, unknown>;
}

function encodeField(value: unknown, kind: FieldKind): string {
  if (kind.kind === "bool") return value ? "1" : "0";
  return String(value);
}

function decodeField(raw: string, kind: FieldKind): unknown {
  switch (kind.kind) {
    case "bool":
      if (raw === "1" || raw === "true") return true;
      if (raw === "0" || raw === "false") return false;
      return undefined;
    case "number": {
      const n = Number(raw);
      if (!Number.isFinite(n)) return undefined;
      let value = clamp(n, kind.min, kind.max);
      if (kind.snap && kind.snap.length > 0) {
        let best = kind.snap[0];
        for (const candidate of kind.snap) {
          if (Math.abs(candidate - value) < Math.abs(best - value)) best = candidate;
        }
        value = best;
      }
      return value;
    }
    case "enum":
      return kind.values.includes(raw) ? raw : undefined;
    case "string":
      return raw.length <= kind.maxLength ? raw : undefined;
  }
}

function cloneState(s: AppState): AppState {
  return JSON.parse(JSON.stringify(s)) as AppState;
}

function isEffectId(value: string | null): value is EffectId {
  if (value === null) return false;
  return EFFECTS.some((e) => e.id === value);
}

/* ---------------------------------------------------------- hash codec ---- */

/** "#tab=agent&fx=orb&orb.state=solving" — "" when everything is default. */
export function encodeHash(s: AppState): string {
  const params = new URLSearchParams();

  if (s.tab !== DEFAULT_STATE.tab) params.set("tab", s.tab);
  if (s.effect !== DEFAULT_STATE.effect) params.set("fx", s.effect);
  if (s.mode !== DEFAULT_STATE.mode) params.set("mode", s.mode);

  for (const { id } of EFFECTS) {
    const row = deckRow(s.deck, id);
    const defaults = deckRow(DEFAULT_STATE.deck, id);
    const schema = SCHEMA[id];
    for (const field of Object.keys(schema)) {
      const kind = schema[field];
      if (!kind) continue;
      const value = row[field];
      if (value === undefined || value === defaults[field]) continue;
      params.set(`${id}.${field}`, encodeField(value, kind));
    }
  }

  const query = params.toString();
  return query ? `#${query}` : "";
}

/** Unknown keys and invalid values fall back to the defaults; numbers are clamped. */
export function decodeHash(hash: string): AppState {
  const state = cloneState(DEFAULT_STATE);
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return state;

  const params = new URLSearchParams(raw);

  const tab = params.get("tab");
  if (tab === "deck" || tab === "agent") state.tab = tab;

  const fx = params.get("fx");
  if (isEffectId(fx)) state.effect = fx;

  const mode = params.get("mode");
  if (mode === "fx" || mode === "plain") state.mode = mode;

  params.forEach((value, key) => {
    const dot = key.indexOf(".");
    if (dot <= 0) return;
    const id = key.slice(0, dot);
    const field = key.slice(dot + 1);
    if (!isEffectId(id)) return;
    const kind = SCHEMA[id][field];
    if (!kind) return;
    const decoded = decodeField(value, kind);
    if (decoded === undefined) return;
    deckRow(state.deck, id)[field] = decoded;
  });

  return state;
}

/* ------------------------------------------------------------ derived ----- */

const BORDER_BASE_DURATION = 1.96;
const LINE_BASE_DURATION = 2.4;

/** BorderBeam `duration`: base seconds divided by our 0.25..3 speed multiplier. */
export function beamDuration(p: BeamParams): number {
  const base = p.size === "line" ? LINE_BASE_DURATION : BORDER_BASE_DURATION;
  const speed = p.speed > 0 ? p.speed : 1;
  return Math.round((base / speed) * 100) / 100;
}

/* ------------------------------------------------------------ snippets ---- */

function num(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function prop(name: string, value: string | number | boolean): string {
  if (typeof value === "string") return `${name}="${value}"`;
  return `${name}={${String(value)}}`;
}

function openTag(name: string, attrs: string[], selfClosing: boolean): string {
  const body = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
  return `<${name}${body}${selfClosing ? " />" : ">"}`;
}

export function beamJsx(p: BeamParams): string {
  const d = BEAM_DEFAULTS;
  const attrs: string[] = [];
  if (p.size !== d.size) attrs.push(prop("size", p.size));
  if (p.color !== d.color) attrs.push(prop("colorVariant", p.color));
  if (p.speed !== d.speed) attrs.push(prop("duration", beamDuration(p)));
  if (p.strength !== d.strength) attrs.push(prop("strength", num(p.strength)));
  if (p.brightness !== d.brightness) attrs.push(prop("brightness", num(p.brightness)));
  if (p.glowSize !== d.glowSize) attrs.push(prop("glowSize", num(p.glowSize)));
  if (p.active !== d.active) attrs.push(prop("active", p.active));
  return `${openTag("BorderBeam", attrs, false)}\n  <Card />\n</BorderBeam>`;
}

export function orbJsx(p: OrbParams): string {
  const d = ORB_DEFAULTS;
  const attrs: string[] = [];
  if (p.state !== d.state) attrs.push(prop("state", p.state));
  if (p.size !== d.size) attrs.push(prop("size", p.size));
  if (p.speed !== d.speed) attrs.push(prop("speed", num(p.speed)));
  if (p.color !== d.color) attrs.push(prop("color", p.color));
  if (p.dots !== d.dots) attrs.push(prop("dots", Math.max(1, Math.round(10 * p.dots))));
  return openTag("ThinkingOrb", attrs, true);
}

export function avatarJsx(p: AvatarParams): string {
  const d = AVATAR_DEFAULTS;
  const attrs: string[] = [];
  if (p.type !== d.type) attrs.push(prop("type", p.type));
  if (p.state !== d.state) attrs.push(prop("state", p.state));
  if (p.face !== d.face) attrs.push(prop("face", p.face));
  if (p.shading !== d.shading) attrs.push(prop("shading", p.shading));
  if (p.color !== d.color) attrs.push(prop("color", p.color));
  if (p.speed !== d.speed) attrs.push(prop("speed", num(p.speed)));
  if (p.hat !== d.hat) attrs.push(prop("hat", p.hat));
  if (p.glasses !== d.glasses) attrs.push(prop("glasses", p.glasses));
  if (p.headphones !== d.headphones) attrs.push(prop("headphones", p.headphones));
  if (p.follow !== d.follow) attrs.push(prop("interactive", p.follow));
  return openTag("BotAvatar", attrs, true);
}

export function gooeyJsx(p: GooeyParams): string {
  const d = GOOEY_DEFAULTS;
  const liquid: string[] = [];
  if (p.blur !== d.blur) liquid.push(prop("blur", num(p.blur)));
  if (p.fill !== d.fill) liquid.push(prop("fill", p.fill));

  const item: string[] = [];
  if (p.effect !== d.effect) item.push(prop("effect", p.effect));
  if (p.open !== d.open) item.push(prop("scale", p.open ? 1.35 : 1));
  if (p.speed !== d.speed || p.bounce !== d.bounce) {
    item.push(`morph={{ speed: ${num(p.speed)}, bounce: ${num(p.bounce)} }}`);
  }

  return `${openTag("Liquid", liquid, false)}\n  ${openTag("Liquid.Item", item, false)}...</Liquid.Item>\n</Liquid>`;
}

export function voiceJsx(p: VoiceParams): string {
  const d = VOICE_DEFAULTS;
  const attrs: string[] = [];
  if (p.type !== d.type) attrs.push(prop("type", p.type));
  if (p.look !== d.look) attrs.push(prop("look", p.look));
  if (p.color !== d.color) attrs.push(prop("colorVariant", p.color));
  if (!p.live) attrs.push(prop("level", num(p.level)));
  if (p.strength !== d.strength) attrs.push(prop("strength", num(p.strength)));
  if (p.reach !== d.reach) attrs.push(prop("reach", num(p.reach)));
  return `${openTag("VoiceBeam", attrs, false)}...</VoiceBeam>`;
}

export function metalJsx(p: MetalParams): string {
  const d = METAL_DEFAULTS;
  const attrs: string[] = [];
  if (p.variant !== d.variant) attrs.push(prop("variant", p.variant));
  if (p.preset !== d.preset) attrs.push(prop("preset", p.preset));
  if (p.strength !== d.strength) attrs.push(prop("strength", num(p.strength)));
  if (p.glowGain !== d.glowGain) attrs.push(prop("glowGain", num(p.glowGain)));
  return `${openTag("MetalFx", attrs, false)}...</MetalFx>`;
}

const COVER_IMPORT_NAMES: Record<Exclude<ImageCover, "all">, string> = {
  dusk: "coverDusk",
  tide: "coverTide",
  moss: "coverMoss",
};

export function imageJsx(p: ImageParams): string {
  const d = IMAGE_DEFAULTS;
  const attrs: string[] = [];
  if (p.preset !== d.preset) attrs.push(prop("preset", p.preset));
  if (p.cover !== d.cover) {
    const name = p.cover === "all" ? "covers" : COVER_IMPORT_NAMES[p.cover];
    attrs.push(`images={${name}}`);
  }
  if (p.strength !== d.strength) attrs.push(prop("strength", num(p.strength)));
  if (p.pixelScale !== d.pixelScale) attrs.push(prop("pixelScale", num(p.pixelScale)));
  if (p.auto !== d.auto) attrs.push(prop("autoReveal", p.auto));
  return openTag("ImageGeneration", attrs, true);
}
