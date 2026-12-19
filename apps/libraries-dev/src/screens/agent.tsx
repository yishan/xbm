import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent as ReactKeyboardEvent } from "react";
import { BotAvatar } from "bot-avatars";
import { BorderBeam } from "border-beam";
import { ThinkingOrb } from "thinking-orbs";
import { VoiceBeam } from "voice-glow";
import { Liquid } from "liquid-gooey";
import { MetalFx } from "metal-fx";
import { ImageGeneration } from "img-fx";
import type { ImageGenerationHandle } from "img-fx";
import { Button, Segmented, useReducedMotionPref } from "@/ui/controls";
import { usePageHidden, useSimLevel } from "@/lib/hooks";
import type { AppState } from "@/lib/state";
import coverDusk from "@/assets/cover-dusk.jpg";
import coverTide from "@/assets/cover-tide.jpg";
import coverMoss from "@/assets/cover-moss.jpg";

type Theme = "light" | "dark";
type AvatarType = ComponentProps<typeof BotAvatar>["type"];
type AvatarState = ComponentProps<typeof BotAvatar>["state"];
type Panel = "chat" | "cover";

type Bot = {
  id: string;
  name: string;
  initials: string;
  avatarType: AvatarType;
  color: string;
};

const BOTS: Bot[] = [
  { id: "write", name: "写作助手", initials: "写", avatarType: "clover", color: "#7c9cff" },
  { id: "research", name: "资料助手", initials: "资", avatarType: "cat", color: "#f2a65a" },
  { id: "code", name: "代码助手", initials: "码", avatarType: "droid", color: "#59c3a8" },
  { id: "translate", name: "翻译助手", initials: "译", avatarType: "ghost", color: "#c98bf0" },
];

const COVERS: string[] = [coverDusk, coverTide, coverMoss];

const SUGGESTIONS: string[] = ["总结要点", "翻译成英文", "生成封面"];

const MODE_OPTIONS = [
  { id: "fx", label: "特效" },
  { id: "plain", label: "原版" },
];

const PANEL_OPTIONS = [
  { id: "chat", label: "对话" },
  { id: "cover", label: "封面" },
];

type Msg = { id: number; role: "user" | "assistant"; text: string };

const SEED: Msg[] = [
  { id: 1, role: "user", text: "帮我把这段会议记录整理成三条要点" },
  { id: 2, role: "assistant", text: "一、确认封面方向。\n二、周三前完成首版。\n三、周五发布。" },
];

function replyFor(text: string): { text: string; cover?: boolean } {
  if (/封面|cover|配图|图片|图/i.test(text)) {
    return { text: "已生成封面。", cover: true };
  }
  if (/翻译|英文|translate/i.test(text)) {
    return { text: "Translated: three key points are ready." };
  }
  if (/总结|要点|整理|会议|summary/i.test(text)) {
    return { text: "一、确认方向。\n二、周三前完成。\n三、周五发布。" };
  }
  if (/代码|code|报错|bug/i.test(text)) {
    return { text: "已定位到问题并给出修改。" };
  }
  return { text: "好的，已记录。" };
}

function probeWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function BotFace({
  bot,
  size,
  state,
  fx,
  theme,
  paused,
  decorative = false,
}: {
  bot: Bot;
  size: number;
  state: AvatarState;
  fx: boolean;
  theme: Theme;
  paused: boolean;
  decorative?: boolean;
}) {
  if (fx) {
    const avatar = (
      <BotAvatar
        type={bot.avatarType}
        state={state}
        size={size}
        color={bot.color}
        theme={theme}
        paused={paused}
      />
    );
    if (decorative) {
      return (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {avatar}
        </span>
      );
    }
    return avatar;
  }
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full bg-surface-raised text-sm text-foreground"
      style={{ width: size, height: size }}
    >
      {bot.initials}
    </span>
  );
}

function PanelSwitch({
  value,
  onChange,
  fx,
}: {
  value: Panel;
  onChange: (next: Panel) => void;
  fx: boolean;
}) {
  if (!fx) {
    return (
      <div className="w-[176px] shrink-0">
        <Segmented
          label="视图"
          options={PANEL_OPTIONS}
          value={value}
          onChange={(v) => onChange(v === "cover" ? "cover" : "chat")}
        />
      </div>
    );
  }
  return (
    <div
      role="radiogroup"
      aria-label="面板"
      className="relative h-11 w-[176px] shrink-0 overflow-hidden whitespace-nowrap rounded-[10px] bg-surface-inset"
    >
      <Liquid fill="var(--color-surface-raised, rgba(128,128,128,0.22))">
        {PANEL_OPTIONS.map((opt) => (
          <Liquid.Item
            key={opt.id}
            effect="morph"
            x={0}
            y={0}
            scale={1}
            radius={10}
            transition="smooth"
          >
            <button
              type="button"
              role="radio"
              aria-checked={value === opt.id}
              onClick={() => onChange(opt.id === "cover" ? "cover" : "chat")}
              className="h-11 w-[88px] rounded-[10px] text-sm text-foreground transition-colors duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none"
            >
              {opt.label}
            </button>
          </Liquid.Item>
        ))}
      </Liquid>
    </div>
  );
}

function MicIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M12 18v3" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h13" />
      <path d="M12 6l6 6-6 6" />
    </svg>
  );
}

export function AgentScreen({
  state,
  onChange,
  theme,
}: {
  state: AppState;
  onChange: (next: AppState) => void;
  theme: Theme;
}) {
  const fx = state.mode === "fx";
  const reduced = useReducedMotionPref();
  const hidden = usePageHidden();
  const webgl = useMemo(() => probeWebGL(), []);

  const [botId, setBotId] = useState<string>(BOTS[0].id);
  const [messages, setMessages] = useState<Msg[]>(SEED);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [micOn, setMicOn] = useState(false);
  const [panel, setPanel] = useState<Panel>("chat");
  const [coverIndex, setCoverIndex] = useState(0);

  const level = useSimLevel(micOn, reduced);

  const genRef = useRef<ImageGenerationHandle | null>(null);
  const queueRef = useRef<string[]>([]);
  const runningRef = useRef(false);
  const nextIdRef = useRef(SEED.length + 1);
  const timersRef = useRef<Set<number>>(new Set());
  const reducedRef = useRef(reduced);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  };

  const push = (role: Msg["role"], text: string) => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setMessages((prev) => [...prev, { id, role, text }]);
    return id;
  };

  const stream = (id: number, full: string, done: () => void) => {
    if (reducedRef.current || full.length === 0) {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text: full } : m)));
      done();
      return;
    }
    let i = 0;
    const step = () => {
      i += 1;
      const slice = full.slice(0, i);
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text: slice } : m)));
      if (i < full.length) later(step, 25);
      else done();
    };
    later(step, 25);
  };

  const runNext = () => {
    if (runningRef.current) return;
    const text = queueRef.current.shift();
    if (text === undefined) {
      setBusy(false);
      return;
    }
    runningRef.current = true;
    setBusy(true);
    push("user", text);
    const reply = replyFor(text);
    later(() => {
      const id = push("assistant", "");
      if (reply.cover) {
        setPanel("cover");
        setCoverIndex((i) => (i + 1) % COVERS.length);
      }
      stream(id, reply.text, () => {
        runningRef.current = false;
        runNext();
      });
    }, 1200);
  };

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    queueRef.current.push(text);
    runNext();
  };

  const sendInput = () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    submit(text);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    sendInput();
  };

  const selectBot = (id: string) => {
    if (id === botId) return;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current.clear();
    queueRef.current = [];
    runningRef.current = false;
    setBusy(false);
    setBotId(id);
    setMessages([]);
    setPanel("chat");
  };

  const regenerate = () => {
    setCoverIndex((i) => (i + 1) % COVERS.length);
    genRef.current?.triggerRegenerate();
  };

  const selected = BOTS.find((b) => b.id === botId) ?? BOTS[0];
  const avPaused = reduced || hidden;
  const beaming = fx && busy;
  const cover = COVERS[coverIndex];

  const pillClass =
    "min-h-11 rounded-full bg-surface px-4 text-sm text-foreground transition-colors duration-150 ease-out hover:bg-surface-raised active:scale-[0.97] motion-reduce:transition-none";

  const composer = (
    <div className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-2 focus-within:[outline:2px_solid_var(--color-ring)] focus-within:outline-offset-2">
      <input
        type="text"
        aria-label="消息"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 bg-transparent px-1 text-base text-foreground outline-none md:text-sm"
      />
      <button
        type="button"
        aria-label="模拟语音"
        aria-pressed={micOn}
        onClick={() => setMicOn((v) => !v)}
        className="grid size-9 shrink-0 place-items-center rounded-[8px] text-muted-foreground transition-colors duration-150 ease-out hover:bg-surface-raised hover:text-foreground aria-pressed:bg-surface-raised aria-pressed:text-foreground active:scale-[0.97] pointer-coarse:size-11 motion-reduce:transition-none"
      >
        <MicIcon />
      </button>
      <button
        type="button"
        aria-label="发送"
        onClick={sendInput}
        className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-brand text-brand-foreground transition-colors duration-150 ease-out active:scale-[0.97] pointer-coarse:size-11 motion-reduce:transition-none"
      >
        <SendIcon />
      </button>
    </div>
  );

  const cardBody = (
    <div className="flex min-w-0 flex-col gap-3 rounded-[14px] bg-stage p-3 ring-1 ring-border">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BotFace
            bot={selected}
            size={40}
            state={busy ? "working" : "default"}
            fx={fx}
            theme={theme}
            paused={avPaused}
            decorative
          />
          <span className="text-sm text-foreground">{selected.name}</span>
        </div>
        <PanelSwitch value={panel} onChange={setPanel} fx={fx} />
      </div>

      {panel === "chat" ? (
        <ol
          aria-live="polite"
          className="flex max-h-[min(52vh,360px)] flex-col gap-3 overflow-y-auto pr-1"
        >
          {messages.map((m) => {
            if (m.role === "user") {
              return (
                <li key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-line rounded-[10px] bg-brand px-3 py-2 text-sm text-brand-foreground">
                    {m.text}
                  </p>
                </li>
              );
            }
            const pending = m.text === "";
            if (pending && !fx) return null;
            return (
              <li key={m.id} className="flex items-start gap-2">
                <BotFace
                  bot={selected}
                  size={28}
                  state="default"
                  fx={fx}
                  theme={theme}
                  paused={avPaused}
                />
                {pending ? (
                  <span className="grid h-10 place-items-center rounded-[10px] bg-surface px-3">
                    <ThinkingOrb state="working" size={20} theme={theme} paused={avPaused} />
                  </span>
                ) : (
                  <p className="max-w-[85%] whitespace-pre-line rounded-[10px] bg-surface px-3 py-2 text-sm text-foreground">
                    {m.text}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="flex flex-col items-start gap-3">
          {fx && webgl && !reduced ? (
            <ImageGeneration
              ref={genRef}
              preset="pixels-organic"
              theme={theme}
              images={[cover]}
              autoReveal
              paused={hidden}
              borderRadius={16}
            >
              <div className="h-[280px] w-[280px] overflow-hidden rounded-[16px] sm:h-[320px] sm:w-[320px]">
                <img src={cover} alt="" className="h-full w-full object-cover" />
              </div>
            </ImageGeneration>
          ) : (
            <img
              src={cover}
              alt=""
              className="h-[280px] w-[280px] rounded-[16px] object-cover sm:h-[320px] sm:w-[320px]"
            />
          )}
          <Button onClick={regenerate}>重新生成</Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) =>
          fx ? (
            <MetalFx key={s} variant="button" preset="silver" theme={theme} paused={avPaused}>
              <button type="button" onClick={() => submit(s)} className={pillClass}>
                {s}
              </button>
            </MetalFx>
          ) : (
            <button key={s} type="button" onClick={() => submit(s)} className={pillClass}>
              {s}
            </button>
          ),
        )}
      </div>

      {fx ? (
        <VoiceBeam theme={theme} level={level} paused={hidden}>
          {composer}
        </VoiceBeam>
      ) : (
        composer
      )}
    </div>
  );

  const card = beaming ? (
    <div data-beam className="min-w-0">
      <BorderBeam theme={theme} active={beaming}>
        {cardBody}
      </BorderBeam>
    </div>
  ) : (
    cardBody
  );

  return (
    <div className="flex w-full flex-col gap-4 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-surface-raised px-3 py-1 text-xs text-muted-foreground">
          示例数据
        </span>
        <div className="w-[200px] shrink-0">
          <Segmented
            label="模式"
            options={MODE_OPTIONS}
            value={state.mode}
            onChange={(v) => onChange({ ...state, mode: v === "plain" ? "plain" : "fx" })}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <section aria-label="助手" className="min-w-0">
          <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-lg:[mask-image:linear-gradient(to_right,black_calc(100%_-_32px),transparent)] lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
            {BOTS.map((bot) => {
              const active = bot.id === botId;
              return (
                <li key={bot.id} className="shrink-0 lg:w-full">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectBot(bot.id)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-[10px] bg-surface px-3 py-2 text-left text-sm text-foreground transition-colors duration-150 ease-out aria-pressed:bg-surface-raised active:scale-[0.97] motion-reduce:transition-none"
                  >
                    <BotFace
                      bot={bot}
                      size={36}
                      state={active && busy ? "working" : "default"}
                      fx={fx}
                      theme={theme}
                      paused={avPaused}
                      decorative
                    />
                    <span className="whitespace-nowrap">{bot.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="min-w-0">{card}</div>
      </div>
    </div>
  );
}
