import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Segmented, useReducedMotionPref } from "../ui/controls";
import { SakugaElement } from "../sakuga/element";
import {
  HIDE_DEMO_CHROME,
  THEME_PATCH,
  applyLook,
  loadControls,
  patchShadow,
  setShadowAttr,
  setShadowText,
  setSpeed,
  stopFx,
} from "../sakuga/fx";
import type { Look } from "../sakuga/params";

type Mode = "loud" | "calm";
type RunState = "idle" | "thinking" | "tool" | "streaming" | "done";
type Role = "user" | "agent";
type Message = { id: number; role: Role; text: string };
type CommandItem = { id: string; label: string; activeText: string };

type AgentStatusEl = HTMLElement & {
  state: string;
  runTurn: () => void;
};

type CommandEl = HTMLElement & {
  items: CommandItem[];
  filtered: CommandItem[];
  idx: number;
  execIdx: number;
  renderRows: () => void;
};

type NotifyEl = HTMLElement & {
  items: string[];
  renderStack: () => void;
  incoming: (label: string) => void;
};

const MODE_OPTIONS: readonly { id: Mode; label: string }[] = [
  { id: "loud", label: "热血" },
  { id: "calm", label: "安静" },
];

const STATE_LABELS: Record<RunState, string> = {
  idle: "空闲",
  thinking: "思考中",
  tool: "调用工具",
  streaming: "输出中",
  done: "完成",
};

const SEED_MESSAGES: Message[] = [
  { id: 1, role: "user", text: "把今天的构建结果汇总一下" },
  { id: 2, role: "agent", text: "3 个构建通过，1 个预览等待确认。" },
];

const INITIAL_NOTIFICATIONS = ["构建通过", "预览已部署", "3 条新评论"];

const REPLIES = [
  "已汇总：3 个构建通过，1 个预览等待确认。",
  "已把 2 条评论整理成待办，最早的一条在昨天。",
  "预览链接已更新，首页卡片显示正常。",
  "没有发现新的失败任务，下一次检查在明早。",
];

const DEFAULT_PROMPT = "把今天的构建结果汇总一下";

const COMMAND_ITEMS: CommandItem[] = [
  { id: "rerun", label: "重新运行", activeText: "运行中…" },
  { id: "clear", label: "清空对话", activeText: "清空中…" },
  { id: "theme", label: "切换主题", activeText: "切换中…" },
];

const MAX_NOTIFICATIONS = 3;
const MAX_QUEUE = 3;

export function AgentScreen({
  look,
  dark,
  onToggleTheme,
}: {
  look: Look;
  dark: boolean;
  onToggleTheme: () => void;
}) {
  const reduced = useReducedMotionPref();

  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>("loud");
  const [messages, setMessages] = useState<Message[]>(SEED_MESSAGES);
  const [runState, setRunState] = useState<RunState>("idle");
  const [notifications, setNotifications] = useState<string[]>(INITIAL_NOTIFICATIONS);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");

  const listRef = useRef<HTMLOListElement | null>(null);
  const composerRef = useRef<HTMLElement | null>(null);
  const agentRef = useRef<AgentStatusEl | null>(null);
  const commandRef = useRef<CommandEl | null>(null);
  const notifyRef = useRef<NotifyEl | null>(null);

  const idRef = useRef(3);
  const runStateRef = useRef<RunState>("idle");
  const modeRef = useRef<Mode>("loud");
  const prevModeRef = useRef<Mode>("loud");
  const reducedRef = useRef(reduced);
  const notificationsRef = useRef<string[]>(INITIAL_NOTIFICATIONS);
  const lastPromptRef = useRef<string | null>(null);
  const toggleThemeRef = useRef(onToggleTheme);

  const replyRef = useRef("");
  const replyIndexRef = useRef(0);
  const agentMsgIdRef = useRef<number | null>(null);
  const streamTimerRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const queueRef = useRef<string[]>([]);
  const runRef = useRef<(text: string) => void>(() => {});
  const composingRef = useRef(false);

  /* ------------------------------------------------------------------ */
  /* state mirrors                                                       */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    lastPromptRef.current = lastPrompt;
  }, [lastPrompt]);

  useEffect(() => {
    toggleThemeRef.current = onToggleTheme;
  }, [onToggleTheme]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  /* ------------------------------------------------------------------ */
  /* timers                                                              */
  /* ------------------------------------------------------------------ */

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];
  }, []);

  const stopStreaming = useCallback(() => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  }, []);

  const addNotification = useCallback((label: string) => {
    setNotifications((prev) => [label, ...prev].slice(0, MAX_NOTIFICATIONS));
  }, []);

  /* ------------------------------------------------------------------ */
  /* run helpers                                                         */
  /* ------------------------------------------------------------------ */

  const startStreaming = useCallback(() => {
    const full = replyRef.current;
    if (!full) return;

    const id = idRef.current++;
    agentMsgIdRef.current = id;
    setMessages((prev) => [...prev, { id, role: "agent", text: "" }]);

    if (reducedRef.current) {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text: full } : m)));
      return;
    }

    let shown = 0;
    streamTimerRef.current = window.setInterval(() => {
      shown = Math.min(full.length, shown + 2);
      const text = full.slice(0, shown);
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text } : m)));
      if (shown >= full.length) stopStreaming();
    }, 40);
  }, [stopStreaming]);

  const settleDone = useCallback(
    (announce: boolean) => {
      const full = replyRef.current;
      const id = agentMsgIdRef.current;

      if (id === null) {
        if (full) {
          const newId = idRef.current++;
          agentMsgIdRef.current = newId;
          setMessages((prev) => [...prev, { id: newId, role: "agent", text: full }]);
        }
      } else {
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text: full } : m)));
      }

      runStateRef.current = "done";
      setRunState("done");

      if (announce) {
        addNotification("回复已完成");
        if (modeRef.current === "loud") {
          const el = notifyRef.current;
          if (el && typeof el.incoming === "function") el.incoming("回复已完成");
        }
      }

      const timer = window.setTimeout(() => {
        if (runStateRef.current !== "done") return;
        runStateRef.current = "idle";
        setRunState("idle");
        agentMsgIdRef.current = null;
        if (modeRef.current === "loud") {
          const el = agentRef.current;
          if (el) el.state = "idle";
        }

        const next = queueRef.current.shift();
        if (next !== undefined) runRef.current(next);
      }, 1200);
      timersRef.current.push(timer);
    },
    [addNotification],
  );

  const transition = useCallback(
    (next: RunState) => {
      const current = runStateRef.current;
      if (current === next) return;
      if (current === "done") return;
      if (next === "idle") return;

      if (next === "done") {
        stopStreaming();
        settleDone(true);
        return;
      }

      runStateRef.current = next;
      setRunState(next);
      if (next === "streaming") startStreaming();
    },
    [settleDone, startStreaming, stopStreaming],
  );

  const scheduleCalmRun = useCallback(() => {
    clearTimers();
    timersRef.current = [
      window.setTimeout(() => transition("thinking"), 0),
      window.setTimeout(() => transition("tool"), 1550),
      window.setTimeout(() => transition("streaming"), 2800),
      window.setTimeout(() => transition("done"), 4200),
    ];
  }, [clearTimers, transition]);

  const runNow = useCallback(
    (text: string) => {
      setLastPrompt(text);

      const userId = idRef.current++;
      setMessages((prev) => [...prev, { id: userId, role: "user", text }]);

      replyRef.current = REPLIES[replyIndexRef.current % REPLIES.length];
      replyIndexRef.current += 1;
      agentMsgIdRef.current = null;

      clearTimers();
      runStateRef.current = "thinking";
      setRunState("thinking");

      if (modeRef.current === "loud") {
        const el = agentRef.current;
        if (el && typeof el.runTurn === "function") {
          el.runTurn();
        } else {
          scheduleCalmRun();
        }
      } else {
        scheduleCalmRun();
      }
    },
    [clearTimers, scheduleCalmRun],
  );

  const run = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;

      if (runStateRef.current !== "idle") {
        if (queueRef.current.length < MAX_QUEUE) queueRef.current.push(text);
        return;
      }

      runNow(text);
    },
    [runNow],
  );

  useEffect(() => {
    runRef.current = run;
  }, [run]);

  const clearConversation = useCallback(() => {
    queueRef.current = [];
    setMessages([]);
    addNotification("对话已清空");
    if (modeRef.current === "loud") {
      const el = notifyRef.current;
      if (el && typeof el.incoming === "function") el.incoming("对话已清空");
    }
  }, [addNotification]);

  /* ------------------------------------------------------------------ */
  /* vendored controls + fx                                              */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    let cancelled = false;

    loadControls(["button", "agent-status", "composer", "command", "notify-stack"])
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        /* leave the panels empty; nothing to show */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    applyLook(look, dark);
    setSpeed(look.speed);
  }, [ready, look, dark]);

  useEffect(() => {
    return () => {
      clearTimers();
      stopStreaming();
      queueRef.current = [];
      stopFx();
    };
  }, [clearTimers, stopStreaming]);

  useEffect(() => {
    const prev = prevModeRef.current;
    modeRef.current = mode;
    prevModeRef.current = mode;
    if (prev === mode) return;

    clearTimers();
    if (runStateRef.current !== "idle") {
      stopStreaming();
      settleDone(runStateRef.current !== "done");
    }
  }, [mode, clearTimers, settleDone, stopStreaming]);

  useEffect(() => {
    if (!ready || mode !== "loud") return;

    const composerEl = composerRef.current;
    const agentEl = agentRef.current;
    const commandEl = commandRef.current;
    const notifyEl = notifyRef.current;

    patchShadow(composerEl, HIDE_DEMO_CHROME.composer ?? "", "chrome");
    patchShadow(composerEl, THEME_PATCH.composer ?? "", "theme");
    patchShadow(agentEl, HIDE_DEMO_CHROME["agent-status"] ?? "", "hide-demo");
    patchShadow(commandEl, HIDE_DEMO_CHROME.command ?? "", "hide-demo");
    patchShadow(commandEl, THEME_PATCH.command ?? "", "theme");
    patchShadow(notifyEl, HIDE_DEMO_CHROME["notify-stack"] ?? "", "hide-demo");
    patchShadow(notifyEl, THEME_PATCH["notify-stack"] ?? "", "theme");

    if (commandEl) {
      setShadowAttr(commandEl, "input", "placeholder", "搜索命令");
      setShadowAttr(commandEl, "input", "aria-label", "搜索命令");

      const items = COMMAND_ITEMS.map((item) => ({ ...item }));
      commandEl.items = items;
      commandEl.filtered = [...items];
      commandEl.idx = 0;
      commandEl.execIdx = -1;
      if (typeof commandEl.renderRows === "function") commandEl.renderRows();
    }

    if (notifyEl) {
      setShadowText(notifyEl, ".clear", "清空");
      notifyEl.items = [...notificationsRef.current];
      if (typeof notifyEl.renderStack === "function") notifyEl.renderStack();
    }

    const handleSend = (event: Event) => {
      const detail = (event as CustomEvent<{ text?: string }>).detail;
      run(detail?.text ?? "");
    };

    const handleAgentState = (event: Event) => {
      const state = (event as CustomEvent<{ state?: RunState }>).detail?.state;
      if (state === "thinking" || state === "tool" || state === "streaming" || state === "done") {
        transition(state);
      }
    };

    const handleExecute = (event: Event) => {
      const id = (event as CustomEvent<{ item?: { id?: string } }>).detail?.item?.id;
      if (id === "rerun") {
        run(lastPromptRef.current ?? DEFAULT_PROMPT);
      } else if (id === "clear") {
        clearConversation();
      } else if (id === "theme") {
        toggleThemeRef.current();
      }
    };

    const handleClear = () => {
      setNotifications([]);
    };

    /* Composer IME guard: swallow the Enter that confirms a composition so
       the vendored send handler on the inner input never fires. */
    const composerShadow = composerEl?.shadowRoot ?? null;
    const handleComposerKeyDown = (event: Event) => {
      if (!(event instanceof KeyboardEvent)) return;
      if (event.key === "Enter" && (event.isComposing || event.keyCode === 229)) {
        event.stopPropagation();
      }
    };
    composerShadow?.addEventListener("keydown", handleComposerKeyDown, { capture: true });

    composerEl?.addEventListener("send", handleSend);
    agentEl?.addEventListener("statechange", handleAgentState);
    commandEl?.addEventListener("execute", handleExecute);
    notifyEl?.addEventListener("clear", handleClear);

    return () => {
      composerShadow?.removeEventListener("keydown", handleComposerKeyDown, { capture: true });
      composerEl?.removeEventListener("send", handleSend);
      agentEl?.removeEventListener("statechange", handleAgentState);
      commandEl?.removeEventListener("execute", handleExecute);
      notifyEl?.removeEventListener("clear", handleClear);
    };
  }, [ready, mode, run, transition, clearConversation]);

  /* ------------------------------------------------------------------ */
  /* render                                                              */
  /* ------------------------------------------------------------------ */

  const busy =
    runState === "thinking" || runState === "tool" || runState === "streaming";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
          示例数据
        </span>
        <div className="flex items-center gap-2">
          <span id="agent-mode-label" className="text-sm">
            模式
          </span>
          <div className="w-[160px]">
            <Segmented
              label="模式"
              labelledBy="agent-mode-label"
              options={MODE_OPTIONS}
              value={mode}
              onChange={setMode}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section
          aria-label="对话"
          className="flex min-h-[400px] flex-col gap-4 rounded-[14px] border border-border bg-stage p-4 lg:min-h-0 lg:self-stretch"
        >
          <ol
            ref={listRef}
            aria-live="polite"
            className="flex max-h-[420px] min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
          >
            {messages.map((message) => (
              <li
                key={message.id}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <p
                  className={`max-w-[85%] rounded-[10px] px-3.5 py-2.5 text-sm leading-relaxed ${
                    message.role === "user"
                      ? "bg-brand text-brand-foreground"
                      : "bg-surface text-foreground"
                  }`}
                >
                  {message.text}
                </p>
              </li>
            ))}
          </ol>

          {mode === "loud" ? (
            ready ? (
              <div className="mt-auto">
                <SakugaElement
                  tag="sakuga-composer"
                  attrs={{ placeholder: "给 Agent 发消息", style: "display:block;width:100%" }}
                  elRef={(el) => {
                    composerRef.current = el;
                  }}
                />
              </div>
            ) : null
          ) : (
            <form
              className="mt-auto flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (composingRef.current) return;
                const text = inputValue.trim();
                if (!text) return;
                setInputValue("");
                run(text);
              }}
            >
              <input
                aria-label="消息"
                placeholder="给 Agent 发消息"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                onCompositionStart={() => {
                  composingRef.current = true;
                }}
                onCompositionEnd={() => {
                  composingRef.current = false;
                }}
                className="h-11 min-w-0 flex-1 rounded-[8px] border border-border bg-surface-inset px-3 text-base md:text-sm"
              />
              <Button type="submit" variant="brand" className="h-11">
                发送
              </Button>
            </form>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section
            aria-label="Agent 状态"
            className="flex min-h-[150px] items-center justify-center rounded-[10px] border border-border bg-surface p-4"
          >
            {mode === "loud" ? (
              ready ? (
                <SakugaElement
                  tag="sakuga-agent-status"
                  attrs={{ state: "idle" }}
                  elRef={(el) => {
                    agentRef.current = el as AgentStatusEl | null;
                  }}
                />
              ) : null
            ) : (
              <div
                role="status"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${busy ? "bg-brand" : "bg-muted-foreground"}`}
                />
                {STATE_LABELS[runState]}
              </div>
            )}
          </section>

          <section
            aria-label="命令"
            className="flex min-h-[200px] flex-col items-center justify-center rounded-[10px] border border-border bg-surface p-4"
          >
            {mode === "loud" ? (
              ready ? (
                <SakugaElement
                  tag="sakuga-command"
                  elRef={(el) => {
                    commandRef.current = el as CommandEl | null;
                  }}
                />
              ) : null
            ) : (
              <div role="group" aria-label="命令" className="flex w-full flex-col gap-2">
                <Button
                  className="w-full justify-center border border-border"
                  onClick={() => run(lastPromptRef.current ?? DEFAULT_PROMPT)}
                >
                  重新运行
                </Button>
                <Button
                  className="w-full justify-center border border-border"
                  onClick={clearConversation}
                >
                  清空对话
                </Button>
                <Button
                  className="w-full justify-center border border-border"
                  onClick={() => toggleThemeRef.current()}
                >
                  切换主题
                </Button>
              </div>
            )}
          </section>

          <section
            aria-label="通知"
            className="flex min-h-[200px] flex-col justify-center gap-2 rounded-[10px] border border-border bg-surface p-4"
          >
            {mode === "loud" ? (
              ready ? (
                <SakugaElement
                  tag="sakuga-notify-stack"
                  elRef={(el) => {
                    notifyRef.current = el as NotifyEl | null;
                  }}
                />
              ) : null
            ) : (
              <>
                {notifications.length > 0 ? (
                  <ul className="flex flex-col gap-2">
                    {notifications.slice(0, MAX_NOTIFICATIONS).map((label, index) => (
                      <li
                        key={`${label}-${index}`}
                        className="rounded-[8px] border border-border bg-surface-inset px-3 py-2 text-sm"
                      >
                        {label}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {notifications.length > 0 ? (
                  <Button
                    className="justify-center border border-border"
                    onClick={() => setNotifications([])}
                  >
                    清空
                  </Button>
                ) : null}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
