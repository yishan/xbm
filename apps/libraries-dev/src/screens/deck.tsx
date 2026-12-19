import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";

import { BotAvatar } from "bot-avatars";
import { BorderBeam } from "border-beam";
import { ImageGeneration } from "img-fx";
import type { ImageGenerationHandle } from "img-fx";
import { Liquid } from "liquid-gooey";
import { MetalFx } from "metal-fx";
import { ThinkingOrb } from "thinking-orbs";
import { VoiceBeam } from "voice-glow";

import { COVERS } from "@/lib/covers";
import { hasWebGL, useCopy, usePageHidden, useSimLevel } from "@/lib/hooks";
import {
  DEFAULT_STATE,
  EFFECTS,
  avatarJsx,
  beamJsx,
  gooeyJsx,
  imageJsx,
  metalJsx,
  orbJsx,
  voiceJsx,
} from "@/lib/state";
import type { AppState } from "@/lib/state";
import {
  Button,
  Segmented,
  Select,
  Slider,
  Switch,
  useReducedMotionPref,
} from "@/ui/controls";

type Theme = "light" | "dark";
type Deck = AppState["deck"];
type EffectId = (typeof EFFECTS)[number]["id"];
type Patch<T> = { [P in keyof T]?: T[P] | string };

interface Option {
  id: string;
  label: string;
}

export interface DeckScreenProps {
  state: AppState;
  onChange: (next: AppState) => void;
  theme: Theme;
  shareUrl: string;
}

const ACCENT = {
  ink: "#1f1d2e",
  blue: "#3b82f6",
  orange: "#f97316",
  pink: "#ec4899",
} as const;

function titleCase(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1);
}

function opts(ids: readonly string[], labels: Record<string, string> = {}): Option[] {
  return ids.map((id) => ({ id, label: labels[id] ?? titleCase(id) }));
}

const BEAM_SIZES = opts(["sm", "md", "line", "pulse-outside", "pulse-inner"], {
  sm: "Small",
  md: "Medium",
  line: "Line",
  "pulse-outside": "Pulse out",
  "pulse-inner": "Pulse in",
});

const COLORS = opts([
  "colorful",
  "mono",
  "ocean",
  "sunset",
  "forest",
  "candy",
  "ice",
  "gold",
]);

const ORB_STATES = opts([
  "working",
  "searching",
  "solving",
  "listening",
  "connecting",
  "weaving",
  "composing",
  "breathing",
  "shaping",
]);

const ORB_SIZES: Option[] = [
  { id: "64", label: "64" },
  { id: "32", label: "32" },
  { id: "20", label: "20" },
];

const TINTS: Option[] = [
  { id: "", label: "Default" },
  { id: ACCENT.ink, label: "Ink" },
  { id: ACCENT.blue, label: "Blue" },
  { id: ACCENT.orange, label: "Orange" },
];

const AVATAR_TYPES = opts([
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
]);

const AVATAR_STATES: Option[] = [
  { id: "default", label: "Idle" },
  { id: "working", label: "Working" },
  { id: "sleeping", label: "Sleeping" },
];

const AVATAR_FACES: Option[] = [
  { id: "eyes", label: "Eyes" },
  { id: "mouth", label: "Mouth" },
];

const SHADINGS = opts(["crisp", "smooth", "plastic", "flat", "fabric"]);

const AVATAR_TINTS: Option[] = [
  { id: "", label: "Default" },
  { id: ACCENT.ink, label: "Ink" },
  { id: ACCENT.blue, label: "Blue" },
  { id: ACCENT.pink, label: "Pink" },
];

const HATS = opts(["none", "beret", "beanie", "party", "crown"]);
const GLASSES = opts(["none", "round", "square", "shades"]);

const GOOEY_EFFECTS: Option[] = [
  { id: "morph", label: "Morph" },
  { id: "move", label: "Move" },
];

const FILLS: Option[] = [
  { id: "", label: "Theme" },
  { id: ACCENT.blue, label: "Blue" },
  { id: ACCENT.pink, label: "Pink" },
];

const VOICE_TYPES: Option[] = [
  { id: "default", label: "Default" },
  { id: "pill", label: "Pill" },
  { id: "mobile", label: "Mobile" },
];

const VOICE_LOOKS: Option[] = [
  { id: "glow", label: "Glow" },
  { id: "dither", label: "Dither" },
];

const METAL_VARIANTS: Option[] = [
  { id: "button", label: "Button" },
  { id: "circle", label: "Circle" },
];

const METAL_PRESETS: Option[] = [
  { id: "chromatic", label: "Chromatic" },
  { id: "silver", label: "Silver" },
  { id: "gold", label: "Gold" },
];

const IMAGE_PRESETS: Option[] = [
  { id: "pixels-organic", label: "Organic" },
  { id: "pixels-mechanic", label: "Mechanic" },
  { id: "sweep-gradient", label: "Sweep" },
];

const IMAGE_COVERS: Option[] = [
  { id: "all", label: "All" },
  { id: "dusk", label: "Dusk" },
  { id: "tide", label: "Tide" },
  { id: "moss", label: "Moss" },
];

function coverLookup(): Record<string, string> {
  return Object.fromEntries(COVERS.map((c): [string, string] => [c.id, c.src]));
}

function coverImages(cover: string): string[] {
  const map = coverLookup();
  const all = COVERS.map((c) => map[c.id]).filter(
    (s): s is string => typeof s === "string",
  );
  if (cover === "all") return all;
  const one = map[cover];
  return typeof one === "string" ? [one] : all;
}

let webglReady: boolean | null = null;

function webgl(): boolean {
  if (webglReady === null) webglReady = hasWebGL();
  return webglReady;
}

function patchEffect<K extends keyof Deck>(
  state: AppState,
  id: K,
  patch: Patch<Deck[K]>,
): AppState {
  const deck = { ...(state.deck as unknown as Record<string, unknown>) };
  const current = state.deck[id] as unknown as Record<string, unknown>;
  deck[id as string] = { ...current, ...(patch as unknown as Record<string, unknown>) };
  return { ...state, deck: deck as unknown as Deck };
}

function sameParams(a: unknown, b: unknown): boolean {
  const ao = (a ?? {}) as Record<string, unknown>;
  const bo = (b ?? {}) as Record<string, unknown>;
  const keys = Object.keys(ao);
  if (keys.length !== Object.keys(bo).length) return false;
  return keys.every((k) => ao[k] === bo[k]);
}

function snippetFor(state: AppState): string {
  switch (state.effect) {
    case "beam":
      return beamJsx(state.deck.beam);
    case "orb":
      return orbJsx(state.deck.orb);
    case "avatar":
      return avatarJsx(state.deck.avatar);
    case "gooey":
      return gooeyJsx(state.deck.gooey);
    case "voice":
      return voiceJsx(state.deck.voice);
    case "metal":
      return metalJsx(state.deck.metal);
    case "image":
      return imageJsx(state.deck.image);
    default:
      return "";
  }
}

function useOrbitLight(
  ref: RefObject<HTMLDivElement | null>,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const el = ref.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const radius = Math.max(rect.width, rect.height) / 2 + 28;
        const angle = ((now - start) / 1000) * 1.4;
        window.dispatchEvent(
          new PointerEvent("pointermove", {
            clientX: cx + Math.cos(angle) * radius,
            clientY: cy + Math.sin(angle) * radius,
          }),
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, ref]);
}

function BeamStage({
  p,
  theme,
  active,
}: {
  p: Deck["beam"];
  theme: Theme;
  active: boolean;
}) {
  const duration = 1.96 / Math.max(0.05, p.speed);
  return (
    <div data-beam className="w-[280px] sm:w-[340px]">
      <BorderBeam
        size={p.size}
        colorVariant={p.color}
        theme={theme}
        duration={duration}
        strength={p.strength}
        brightness={p.brightness}
        glowSize={p.glowSize}
        active={active}
      >
        <div className="flex h-[210px] w-full items-center justify-center rounded-[16px] bg-surface-inset ring-1 ring-border">
          <button
            type="button"
            className="rounded-full bg-surface-raised px-5 py-2 text-sm font-medium text-foreground ring-1 ring-border transition-colors duration-150 ease-out hover:bg-surface active:scale-[0.97] motion-reduce:transition-none pointer-coarse:min-h-11"
          >
            Generate
          </button>
        </div>
      </BorderBeam>
    </div>
  );
}

function OrbStage({
  p,
  theme,
  paused,
}: {
  p: Deck["orb"];
  theme: Theme;
  paused: boolean;
}) {
  const dots = p.dots === 1 ? undefined : Math.max(1, Math.round(10 * p.dots));
  const scale = p.size === 64 ? 2.5 : 3;
  const box = Math.round(p.size * scale);
  return (
    <div
      className="grid shrink-0 place-items-center"
      style={{ width: box, height: box }}
    >
      <div
        style={{
          width: p.size,
          height: p.size,
          transform: `scale(${scale})`,
        }}
      >
        <ThinkingOrb
          state={p.state}
          size={p.size}
          theme={theme}
          speed={p.speed}
          paused={paused}
          color={p.color || undefined}
          dots={dots}
        />
      </div>
    </div>
  );
}

function AvatarStage({
  p,
  theme,
  paused,
  interactive,
}: {
  p: Deck["avatar"];
  theme: Theme;
  paused: boolean;
  interactive: boolean;
}) {
  return (
    <BotAvatar
      type={p.type}
      state={p.state}
      face={p.face}
      shading={p.shading}
      color={p.color || undefined}
      speed={p.speed}
      paused={paused}
      hat={p.hat}
      glasses={p.glasses}
      headphones={p.headphones}
      interactive={interactive}
      theme={theme}
      size={200}
    />
  );
}

function GooeyStage({ p, theme }: { p: Deck["gooey"]; theme: Theme }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fill = p.fill ? p.fill : theme === "dark" ? "#e8e6f2" : "#1f1d2e";
  const ink = theme === "dark" ? "#12111a" : "#f4f2fb";
  const transition = p.bounce >= 0.3 ? "bouncy" : "smooth";
  const morph = { speed: p.speed, bounce: p.bounce };
  const open = p.open;

  const SMALL = 56;
  const MENU_W = 92;
  const MENU_H = 56;
  const STAGE_H = 220;
  const w = width > 0 ? width : 320;

  const menuX = Math.round((w - MENU_W) / 2);
  const menuY = Math.round((STAGE_H - MENU_H) / 2);

  const gap = Math.min(16, Math.max(4, (w - 16 - SMALL * 3) / 2));
  const spreadW = SMALL * 3 + gap * 2;
  const startX = Math.round((w - spreadW) / 2);
  const spreadY = 24;

  const spots = [
    {
      key: "write",
      label: "Write",
      x: open ? startX : menuX - 16,
      y: open ? spreadY : menuY + 2,
    },
    {
      key: "draw",
      label: "Draw",
      x: open ? Math.round(startX + SMALL + gap) : menuX + MENU_W - SMALL + 16,
      y: open ? spreadY : menuY + 2,
    },
    {
      key: "code",
      label: "Code",
      x: open
        ? Math.round(startX + (SMALL + gap) * 2)
        : menuX + Math.round((MENU_W - SMALL) / 2),
      y: open ? spreadY : menuY - 16,
    },
  ];
  const menuPos = open ? { x: menuX, y: 132 } : { x: menuX, y: menuY };
  return (
    <div
      ref={wrapRef}
      className="relative h-[220px] w-full max-w-[320px]"
    >
      <Liquid className="relative h-full w-full" blur={p.blur} fill={fill}>
        {spots.map((s) => (
          <Liquid.Item
            key={s.key}
            effect={p.effect}
            x={s.x}
            y={s.y}
            transition={transition}
            morph={morph}
            style={{ position: "absolute", left: 0, top: 0 }}
          >
            <div
              className="grid size-14 place-items-center rounded-full text-xs font-medium"
              style={{ backgroundColor: fill, color: ink }}
            >
              {s.label}
            </div>
          </Liquid.Item>
        ))}
        <Liquid.Item
          effect={p.effect}
          x={menuPos.x}
          y={menuPos.y}
          transition={transition}
          morph={morph}
          style={{ position: "absolute", left: 0, top: 0 }}
        >
          <div
            className="grid h-14 w-[92px] place-items-center rounded-full text-sm font-medium"
            style={{ backgroundColor: fill, color: ink }}
          >
            Menu
          </div>
        </Liquid.Item>
      </Liquid>
    </div>
  );
}

function VoiceStage({
  p,
  theme,
  reduced,
  hidden,
}: {
  p: Deck["voice"];
  theme: Theme;
  reduced: boolean;
  hidden: boolean;
}) {
  const simulated = useSimLevel(p.live, reduced || hidden);
  const level = p.live ? simulated : p.level;
  return (
    <div className="w-[min(420px,calc(100vw-100px))]">
      <VoiceBeam
        type={p.type}
        look={p.look}
        colorVariant={p.color}
        theme={theme}
        level={level}
        strength={p.strength}
        paused={hidden}
        reach={p.reach}
      >
        <div className="flex h-14 w-[min(420px,calc(100vw-100px))] items-center rounded-[14px] bg-surface-inset px-4 ring-1 ring-border">
          <input
            type="text"
            aria-label="Prompt"
            className="w-full bg-transparent text-base text-foreground md:text-sm"
          />
        </div>
      </VoiceBeam>
    </div>
  );
}

function MetalStage({
  p,
  theme,
  reduced,
  hidden,
}: {
  p: Deck["metal"];
  theme: Theme;
  reduced: boolean;
  hidden: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const orbit = p.orbit && !reduced && !hidden;
  useOrbitLight(wrapRef, orbit);

  return (
    <div ref={wrapRef} className="flex w-full max-w-[340px] justify-center">
      <MetalFx
        variant={p.variant}
        preset={p.preset}
        theme={theme}
        strength={p.strength}
        glowGain={p.glowGain}
        paused={reduced || hidden}
      >
        {p.variant === "circle" ? (
          <button
            type="button"
            aria-label="Upgrade"
            className="grid size-14 place-items-center rounded-full bg-surface-raised text-foreground ring-1 ring-border transition-colors duration-150 ease-out hover:bg-surface active:scale-[0.97] motion-reduce:transition-none"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            className="rounded-full bg-surface-raised px-5 py-2 text-sm font-medium text-foreground ring-1 ring-border transition-colors duration-150 ease-out hover:bg-surface active:scale-[0.97] motion-reduce:transition-none pointer-coarse:min-h-11"
          >
            Upgrade
          </button>
        )}
      </MetalFx>
    </div>
  );
}

function ImageStage({
  p,
  theme,
  reduced,
  hidden,
  handleRef,
}: {
  p: Deck["image"];
  theme: Theme;
  reduced: boolean;
  hidden: boolean;
  handleRef: RefObject<ImageGenerationHandle | null>;
}) {
  const images = coverImages(p.cover);
  const plain = reduced || !webgl();
  const first = images[0];

  if (plain) {
    return (
      <div className="w-[280px] sm:w-[320px]">
        {first ? (
          <img
            src={first}
            alt=""
            className="h-[280px] w-full rounded-[16px] object-cover ring-1 ring-border sm:h-[320px]"
          />
        ) : (
          <div className="h-[280px] w-full rounded-[16px] bg-surface-inset ring-1 ring-border sm:h-[320px]" />
        )}
      </div>
    );
  }

  return (
    <div className="w-[280px] sm:w-[320px]">
      <ImageGeneration
        ref={handleRef}
        preset={p.preset}
        theme={theme}
        strength={p.strength}
        pixelScale={p.pixelScale}
        images={images}
        autoReveal={p.auto && !reduced}
        paused={hidden || reduced}
        borderRadius={16}
      >
        <div className="h-[280px] w-[280px] rounded-[16px] bg-surface-inset ring-1 ring-border sm:h-[320px] sm:w-[320px]" />
      </ImageGeneration>
    </div>
  );
}

export function DeckScreen({
  state,
  onChange,
  theme,
  shareUrl,
}: DeckScreenProps) {
  const reduced = useReducedMotionPref();
  const hidden = usePageHidden();
  const { copied, copy } = useCopy();
  const imageRef = useRef<ImageGenerationHandle | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);

  const selected = state.effect;
  const activeTab = EFFECTS.find((e) => e.id === selected);
  const label = activeTab ? activeTab.label : "";
  const isDefault = sameParams(state.deck[selected], DEFAULT_STATE.deck[selected]);

  const paused = reduced || hidden;

  function select(id: EffectId) {
    if (id !== selected) onChange({ ...state, effect: id });
  }

  function set<K extends keyof Deck>(id: K, patch: Patch<Deck[K]>) {
    onChange(patchEffect(state, id, patch));
  }

  function reset() {
    onChange(patchEffect(state, selected, DEFAULT_STATE.deck[selected]));
  }

  function onTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const ids = EFFECTS.map((x) => x.id);
    const index = ids.indexOf(selected);
    let next = -1;
    if (e.key === "ArrowRight") next = (index + 1) % ids.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + ids.length) % ids.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = ids.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const id = ids[next];
    select(id);
    tabsRef.current
      ?.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`)
      ?.focus();
  }

  function stage(): ReactNode {
    switch (selected) {
      case "beam": {
        const p = state.deck.beam;
        return <BeamStage p={p} theme={theme} active={p.active} />;
      }
      case "orb":
        return <OrbStage p={state.deck.orb} theme={theme} paused={paused} />;
      case "avatar": {
        const p = state.deck.avatar;
        return (
          <AvatarStage
            p={p}
            theme={theme}
            paused={paused}
            interactive={p.follow && !reduced}
          />
        );
      }
      case "gooey":
        return <GooeyStage p={state.deck.gooey} theme={theme} />;
      case "voice":
        return (
          <VoiceStage
            p={state.deck.voice}
            theme={theme}
            reduced={reduced}
            hidden={hidden}
          />
        );
      case "metal":
        return (
          <MetalStage
            p={state.deck.metal}
            theme={theme}
            reduced={reduced}
            hidden={hidden}
          />
        );
      case "image":
        return (
          <ImageStage
            p={state.deck.image}
            theme={theme}
            reduced={reduced}
            hidden={hidden}
            handleRef={imageRef}
          />
        );
      default:
        return null;
    }
  }

  function controls(): ReactNode {
    switch (selected) {
      case "beam": {
        const p = state.deck.beam;
        return (
          <>
            <Select
              id="beam-size"
              label="Size"
              options={BEAM_SIZES}
              value={p.size}
              onChange={(v) => set("beam", { size: v })}
            />
            <Select
              id="beam-color"
              label="Color"
              options={COLORS}
              value={p.color}
              onChange={(v) => set("beam", { color: v })}
            />
            <Slider
              id="beam-speed"
              label="Speed"
              min={0.25}
              max={3}
              step={0.05}
              value={p.speed}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("beam", { speed: v })}
            />
            <Slider
              id="beam-strength"
              label="Strength"
              min={0}
              max={1}
              step={0.01}
              value={p.strength}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("beam", { strength: v })}
            />
            <Slider
              id="beam-brightness"
              label="Brightness"
              min={0.5}
              max={2.5}
              step={0.05}
              value={p.brightness}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("beam", { brightness: v })}
            />
            <Slider
              id="beam-glow"
              label="Glow size"
              min={0.3}
              max={2.5}
              step={0.05}
              value={p.glowSize}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("beam", { glowSize: v })}
            />
            <Switch
              id="beam-active"
              label="Active"
              checked={p.active}
              onChange={(v) => set("beam", { active: v })}
            />
          </>
        );
      }
      case "orb": {
        const p = state.deck.orb;
        return (
          <>
            <Select
              id="orb-state"
              label="State"
              options={ORB_STATES}
              value={p.state}
              onChange={(v) => set("orb", { state: v })}
            />
            <Segmented
              label="Size"
              options={ORB_SIZES}
              value={String(p.size)}
              columns={3}
              onChange={(v) =>
                set("orb", { size: Number(v) as Deck["orb"]["size"] })
              }
            />
            <Slider
              id="orb-speed"
              label="Speed"
              min={0.25}
              max={3}
              step={0.05}
              value={p.speed}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("orb", { speed: v })}
            />
            <Select
              id="orb-color"
              label="Color"
              options={TINTS}
              value={p.color}
              onChange={(v) => set("orb", { color: v })}
            />
            <Slider
              id="orb-dots"
              label="Dots"
              min={0.3}
              max={2}
              step={0.05}
              value={p.dots}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("orb", { dots: v })}
            />
          </>
        );
      }
      case "avatar": {
        const p = state.deck.avatar;
        return (
          <>
            <Select
              id="avatar-type"
              label="Type"
              options={AVATAR_TYPES}
              value={p.type}
              onChange={(v) => set("avatar", { type: v })}
            />
            <Segmented
              label="State"
              options={AVATAR_STATES}
              value={p.state}
              columns={3}
              onChange={(v) => set("avatar", { state: v })}
            />
            <Segmented
              label="Face"
              options={AVATAR_FACES}
              value={p.face}
              columns={2}
              onChange={(v) => set("avatar", { face: v })}
            />
            <Select
              id="avatar-shading"
              label="Shading"
              options={SHADINGS}
              value={p.shading}
              onChange={(v) => set("avatar", { shading: v })}
            />
            <Select
              id="avatar-color"
              label="Color"
              options={AVATAR_TINTS}
              value={p.color}
              onChange={(v) => set("avatar", { color: v })}
            />
            <Slider
              id="avatar-speed"
              label="Speed"
              min={0.25}
              max={3}
              step={0.05}
              value={p.speed}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("avatar", { speed: v })}
            />
            <Select
              id="avatar-hat"
              label="Hat"
              options={HATS}
              value={p.hat}
              onChange={(v) => set("avatar", { hat: v })}
            />
            <Select
              id="avatar-glasses"
              label="Glasses"
              options={GLASSES}
              value={p.glasses}
              onChange={(v) => set("avatar", { glasses: v })}
            />
            <Switch
              id="avatar-headphones"
              label="Headphones"
              checked={p.headphones}
              onChange={(v) => set("avatar", { headphones: v })}
            />
            <Switch
              id="avatar-follow"
              label="Follow pointer"
              checked={p.follow}
              onChange={(v) => set("avatar", { follow: v })}
            />
          </>
        );
      }
      case "gooey": {
        const p = state.deck.gooey;
        return (
          <>
            <Segmented
              label="Effect"
              options={GOOEY_EFFECTS}
              value={p.effect}
              columns={2}
              onChange={(v) => set("gooey", { effect: v })}
            />
            <Slider
              id="gooey-blur"
              label="Blur"
              min={2}
              max={20}
              step={0.5}
              value={p.blur}
              format={(v) => v.toFixed(1)}
              onChange={(v) => set("gooey", { blur: v })}
            />
            <Slider
              id="gooey-speed"
              label="Speed"
              min={0.25}
              max={3}
              step={0.05}
              value={p.speed}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("gooey", { speed: v })}
            />
            <Slider
              id="gooey-bounce"
              label="Bounce"
              min={0}
              max={0.6}
              step={0.01}
              value={p.bounce}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("gooey", { bounce: v })}
            />
            <Segmented
              label="Fill"
              options={FILLS}
              value={p.fill}
              columns={3}
              onChange={(v) => set("gooey", { fill: v })}
            />
            <Switch
              id="gooey-open"
              label="Open"
              checked={p.open}
              onChange={(v) => set("gooey", { open: v })}
            />
          </>
        );
      }
      case "voice": {
        const p = state.deck.voice;
        return (
          <>
            <Segmented
              label="Type"
              options={VOICE_TYPES}
              value={p.type}
              columns={3}
              onChange={(v) => set("voice", { type: v })}
            />
            <Segmented
              label="Look"
              options={VOICE_LOOKS}
              value={p.look}
              columns={2}
              onChange={(v) => set("voice", { look: v })}
            />
            <Select
              id="voice-color"
              label="Color"
              options={COLORS}
              value={p.color}
              onChange={(v) => set("voice", { color: v })}
            />
            <Switch
              id="voice-live"
              label="Live"
              checked={p.live}
              onChange={(v) => set("voice", { live: v })}
            />
            <div
              aria-disabled={p.live || undefined}
              className={p.live ? "pointer-events-none opacity-50" : undefined}
            >
              <Slider
                id="voice-level"
                label="Level"
                min={0}
                max={1}
                step={0.01}
                value={p.level}
                format={(v) => v.toFixed(2)}
                onChange={(v) => set("voice", { level: v })}
              />
            </div>
            <Slider
              id="voice-strength"
              label="Strength"
              min={0}
              max={1.5}
              step={0.05}
              value={p.strength}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("voice", { strength: v })}
            />
            <Slider
              id="voice-reach"
              label="Reach"
              min={0.25}
              max={3}
              step={0.05}
              value={p.reach}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("voice", { reach: v })}
            />
          </>
        );
      }
      case "metal": {
        const p = state.deck.metal;
        return (
          <>
            <Segmented
              label="Variant"
              options={METAL_VARIANTS}
              value={p.variant}
              columns={2}
              onChange={(v) => set("metal", { variant: v })}
            />
            <Segmented
              label="Preset"
              options={METAL_PRESETS}
              value={p.preset}
              columns={3}
              onChange={(v) => set("metal", { preset: v })}
            />
            <Slider
              id="metal-strength"
              label="Strength"
              min={0}
              max={2}
              step={0.05}
              value={p.strength}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("metal", { strength: v })}
            />
            <Slider
              id="metal-glow"
              label="Glow gain"
              min={0}
              max={3}
              step={0.05}
              value={p.glowGain}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("metal", { glowGain: v })}
            />
            {!reduced && (
              <Switch
                id="metal-orbit"
                label="Orbit"
                checked={p.orbit}
                onChange={(v) => set("metal", { orbit: v })}
              />
            )}
          </>
        );
      }
      case "image": {
        const p = state.deck.image;
        return (
          <>
            <Segmented
              label="Preset"
              options={IMAGE_PRESETS}
              value={p.preset}
              columns={3}
              onChange={(v) => set("image", { preset: v })}
            />
            <Segmented
              label="Cover"
              options={IMAGE_COVERS}
              value={p.cover}
              columns={4}
              onChange={(v) => set("image", { cover: v })}
            />
            <Slider
              id="image-strength"
              label="Strength"
              min={0}
              max={1}
              step={0.01}
              value={p.strength}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("image", { strength: v })}
            />
            <Slider
              id="image-pixel-scale"
              label="Pixel scale"
              min={0.5}
              max={3}
              step={0.05}
              value={p.pixelScale}
              format={(v) => `${v.toFixed(2)}×`}
              onChange={(v) => set("image", { pixelScale: v })}
            />
            <Switch
              id="image-auto"
              label="Auto reveal"
              checked={p.auto}
              onChange={(v) => set("image", { auto: v })}
            />
            <Button
              onClick={() => imageRef.current?.triggerReveal()}
              disabled={reduced || !webgl()}
            >
              Reveal
            </Button>
          </>
        );
      }
      default:
        return null;
    }
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div
        ref={tabsRef}
        role="tablist"
        aria-label="效果"
        onKeyDown={onTabKeyDown}
        className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-[10px] bg-surface p-1 ring-1 ring-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-md:[mask-image:linear-gradient(to_right,black_calc(100%_-_32px),transparent)]"
      >
        {EFFECTS.map((e) => {
          const on = e.id === selected;
          return (
            <button
              key={e.id}
              type="button"
              role="tab"
              aria-selected={on}
              data-tab={e.id}
              tabIndex={on ? 0 : -1}
              onClick={() => select(e.id)}
              className={`shrink-0 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none pointer-coarse:min-h-11 ${
                on
                  ? "bg-surface-raised text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {e.label}
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <section
          role="tabpanel"
          aria-label={label}
          className="flex min-h-[340px] items-center justify-center overflow-visible rounded-[14px] bg-stage p-10 ring-1 ring-border md:min-h-[480px]"
        >
          {stage()}
        </section>

        <aside
          aria-label="Deck"
          className="rounded-[10px] bg-surface p-4 ring-1 ring-border md:sticky md:top-4 md:self-start"
        >
          <div className="flex flex-col gap-4">{controls()}</div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
            <Button onClick={() => copy("props", snippetFor(state))}>
              {copied === "props" ? "Copied" : "Copy props"}
            </Button>
            <Button onClick={() => copy("link", shareUrl)}>
              {copied === "link" ? "Copied" : "Copy link"}
            </Button>
            <Button onClick={reset} disabled={isDefault}>
              Reset
            </Button>
            <span aria-live="polite" className="sr-only">
              {copied ? "Copied" : ""}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
