import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { animate as motionAnimate, useAnimate } from "motion/react";
import type { LabState, Mode } from "./state";
import type { PrincipleId } from "./guidance";
import { PRINCIPLES, EASE, DATAVIZ } from "./guidance";
import { effective } from "./stages";
import { EDGES, BAR_MAX, formatKpi, snapshot } from "./sample-data";
import type { ArchNode } from "./sample-data";
import { Slider, ModeToggle } from "./controls";

function easeForCurve(curve: number): "linear" | [number, number, number, number] {
  if (curve === 0) return EASE.standard;
  if (curve === 1) return EASE.enter;
  if (curve === 2) return EASE.exit;
  if (curve === 3) return EASE.overshoot;
  return "linear";
}

function lineToPath(line: number[]): string {
  const w = 240;
  const h = 120;
  const max = 100;
  return line
    .map((value, i) => {
      const x = (i / (line.length - 1)) * w;
      const y = h - (value / max) * h;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function nodePosition(node: ArchNode): { x: number; y: number } {
  return {
    x: 18 + (node.col / 2) * 64,
    y: node.level === 0 ? 16 : node.level === 1 ? 50 : 84,
  };
}

export function Dashboard(props: {
  state: LabState;
  replayAll: number;
  reduced: boolean;
  onValue: (id: PrincipleId, key: string, v: number) => void;
  onMode: (id: PrincipleId, m: Mode) => void;
}): ReactElement {
  const { state, replayAll, reduced, onValue, onMode } = props;

  const [scope, scopeAnimate] = useAnimate<HTMLDivElement>();
  const [tick, setTick] = useState(0);
  const debounceRef = useRef<number | undefined>(undefined);
  const valueRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const linePathRef = useRef<SVGPathElement | null>(null);
  const runIdRef = useRef(0);
  const entranceAnimsRef = useRef<Array<{ stop: () => void; complete?: () => void }>>([]);
  const updateAnimsRef = useRef<Array<{ stop: () => void }>>([]);
  const initialTextRef = useRef<Record<string, string> | null>(null);
  const initialLineRef = useRef<string>("");

  const snap = snapshot(tick);

  // Initial values for elements that we will animate outside React's render path.
  if (initialLineRef.current === "") {
    initialLineRef.current = lineToPath(snap.line);
  }
  if (initialTextRef.current === null) {
    initialTextRef.current = Object.fromEntries(snap.kpis.map((kpi) => [kpi.id, formatKpi(kpi)]));
  }

  const stopEntranceAnimations = () => {
    entranceAnimsRef.current.forEach((animation) => animation.stop());
    entranceAnimsRef.current = [];
  };

  const stopUpdateAnimations = () => {
    updateAnimsRef.current.forEach((animation) => animation.stop());
    updateAnimsRef.current = [];
  };

  const stopAllAnimations = () => {
    stopEntranceAnimations();
    stopUpdateAnimations();
  };

  const finishEntranceAnimations = () => {
    entranceAnimsRef.current.forEach((animation) => {
      if (typeof animation.complete === "function") {
        try {
          animation.complete();
        } catch {
          animation.stop();
        }
      } else {
        animation.stop();
      }
    });
    entranceAnimsRef.current = [];
    // Delayed entrance animations that never started don't reliably jump on complete(); pin the rest pose.
    const board = scope.current;
    if (!board) return;
    board.querySelectorAll<HTMLElement>("[data-kpi],[data-node-pop]").forEach((el) => {
      scopeAnimate(el, { opacity: 1, y: 0, scale: 1 }, { duration: 0 });
    });
    const line = board.querySelector<SVGPathElement>("[data-line-path]");
    if (line) scopeAnimate(line, { strokeDashoffset: 0 }, { duration: 0 });
  };

  const pushEntranceAnimation = (animation: { stop: () => void; complete?: () => void }) => {
    entranceAnimsRef.current.push(animation);
  };

  const pushUpdateAnimation = (animation: { stop: () => void }) => {
    updateAnimsRef.current.push(animation);
  };

  const getParam = (id: PrincipleId, key: string) => {
    const principle = PRINCIPLES.find((p) => p.id === id);
    if (!principle) throw new Error(`Unknown principle ${id}`);
    const param = principle.params.find((p) => p.key === key);
    if (!param) throw new Error(`Unknown param ${key}`);
    return param;
  };

  const playEntrance = () => {
    if (reduced) return;

    const board = scope.current;
    if (!board) return;

    runIdRef.current += 1;
    stopAllAnimations();

    const speed = state.speed;
    const slowEff = effective("slowinout", state.values.slowinout, state.modes.slowinout);
    const ovlEff = effective("overlap", state.values.overlap, state.modes.overlap);
    const antEff = effective("anticipation", state.values.anticipation, state.modes.anticipation);
    const exagEff = effective("exaggeration", state.values.exaggeration, state.modes.exaggeration);

    const durationMs = slowEff.duration;
    const durationSec = durationMs / speed / 1000;
    const ease = easeForCurve(slowEff.curve);
    const overlapPrincipled = state.modes.overlap === "principled";

    const staggerMs = DATAVIZ.staggerMs;
    const groupGapMs = overlapPrincipled ? ovlEff.delayPerLevel * 2 : 0;
    const levelGapMs = overlapPrincipled ? ovlEff.delayPerLevel : 0;
    const lineDrawSec = DATAVIZ.lineDrawMs / speed / 1000;

    const antPrincipled = state.modes.anticipation === "principled";
    const exagPrincipled = state.modes.exaggeration === "principled";

    // ----- initial pose, duration 0 -----
    const kpiEls = Array.from(board.querySelectorAll<HTMLElement>("[data-kpi]"));
    kpiEls.forEach((el) => pushEntranceAnimation(scopeAnimate(el, { opacity: 0, y: 12, scale: 1 }, { duration: 0 })));

    const barEls = Array.from(board.querySelectorAll<HTMLElement>("[data-bar]"));
    barEls.forEach((el) => pushEntranceAnimation(scopeAnimate(el, { scaleY: 0 }, { duration: 0 })));

    pushEntranceAnimation(scopeAnimate("[data-line-path]", { strokeDashoffset: 1 }, { duration: 0 }));

    const nodePops = Array.from(board.querySelectorAll<HTMLElement>("[data-node-pop]"));
    nodePops.forEach((el) => pushEntranceAnimation(scopeAnimate(el, { opacity: 0, y: 12, scale: 1 }, { duration: 0 })));

    // ----- entrance animations, all started together -----
    const animationPromises: Promise<void>[] = [];

    kpiEls.forEach((el, i) => {
      const delay = (i * staggerMs) / speed / 1000;
      const targetY = antPrincipled ? [12, 12 + antEff.offset, 0] : [12, 0];
      const targetOpacity = antPrincipled ? [0, 1, 1] : [0, 1];
      const targetScale = exagPrincipled
        ? [1, 1 + (exagEff.push - 1) * (1 - exagEff.pullBack / 100) * 0.25, 1]
        : [1, 1];
      const times = antPrincipled && exagPrincipled
        ? [0, (antEff.windup / 100) * durationMs / durationMs, 1]
        : antPrincipled
          ? [0, (antEff.windup / 100) * durationMs / durationMs, 1]
          : exagPrincipled
            ? [0, 0.35, 1]
            : [0, 1];

      const anim = scopeAnimate(
        el,
        {
          opacity: targetOpacity,
          y: targetY,
          scale: targetScale,
        },
        {
          duration: durationSec,
          delay,
          ease,
          times,
        }
      );
      pushEntranceAnimation(anim);
      animationPromises.push(anim.finished.catch(() => {}));
    });

    barEls.forEach((el, i) => {
      const targetScaleY = snap.bars[i].value / BAR_MAX;
      const delay = (groupGapMs / speed / 1000) + (i * 40 / speed / 1000);
      const anim = scopeAnimate(el, { scaleY: targetScaleY }, { duration: durationSec, delay, ease });
      pushEntranceAnimation(anim);
      animationPromises.push(anim.finished.catch(() => {}));
    });

    const lineDelaySec = (2 * groupGapMs) / speed / 1000;
    const lineAnim = scopeAnimate(
      "[data-line-path]",
      { strokeDashoffset: 0 },
      { duration: lineDrawSec, delay: lineDelaySec, ease }
    );
    pushEntranceAnimation(lineAnim);
    animationPromises.push(lineAnim.finished.catch(() => {}));

    snap.nodes.forEach((node) => {
      const wrap = board.querySelector<HTMLElement>(`[data-node-id="${node.id}"]`);
      const pop = wrap?.querySelector<HTMLElement>("[data-node-pop]");
      if (!wrap || !pop) return;

      const delay = (3 * groupGapMs + node.level * levelGapMs) / speed / 1000;
      const anim = scopeAnimate(pop, { opacity: 1, y: 0, scale: 1 }, { duration: durationSec, delay, ease });
      pushEntranceAnimation(anim);
      animationPromises.push(anim.finished.catch(() => {}));
    });

    void Promise.all(animationPromises);
  };

  const playEntranceRef = useRef<() => void>(() => {});
  useEffect(() => {
    playEntranceRef.current = playEntrance;
  });

  useEffect(() => {
    playEntranceRef.current();
  }, [replayAll]);

  const scheduleReplay = () => {
    if (debounceRef.current !== undefined) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      if (!reduced) playEntranceRef.current();
    }, 250);
  };

  useLayoutEffect(() => {
    const board = scope.current;
    if (!board) return;

    const initialSnap = snapshot(0);

    initialSnap.bars.forEach((bar, i) => {
      const el = board.querySelector<HTMLElement>(`[data-bar="${i}"]`);
      if (el) scopeAnimate(el, { scaleY: bar.value / BAR_MAX }, { duration: 0 });
    });

    initialSnap.nodes.forEach((node) => {
      const loadEl = board.querySelector<HTMLElement>(`[data-node-id="${node.id}"] [data-load]`);
      if (loadEl) scopeAnimate(loadEl, { scaleX: node.load }, { duration: 0 });
    });

    if (linePathRef.current) {
      linePathRef.current.setAttribute("d", lineToPath(initialSnap.line));
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAnimations();
      if (debounceRef.current !== undefined) window.clearTimeout(debounceRef.current);
    };
  }, []);

  function handleUpdate() {
    const nextTick = tick + 1;
    const prev = snapshot(tick);
    const next = snapshot(nextTick);
    setTick(nextTick);

    // Complete any running entrance so the update starts from the final entrance pose.
    finishEntranceAnimations();

    if (reduced) {
      next.kpis.forEach((kpi) => {
        const valueEl = valueRefs.current[kpi.id];
        if (valueEl) valueEl.textContent = formatKpi(kpi);
      });

      const board = scope.current;
      if (!board) return;

      next.bars.forEach((bar, i) => {
        const barEl = board.querySelector<HTMLElement>(`[data-bar="${i}"]`);
        if (barEl) scopeAnimate(barEl, { scaleY: bar.value / BAR_MAX }, { duration: 0 });
      });

      if (linePathRef.current) {
        scopeAnimate(linePathRef.current, { d: lineToPath(next.line) }, { duration: 0 });
      }

      next.nodes.forEach((node) => {
        const loadEl = board.querySelector<HTMLElement>(`[data-node-id="${node.id}"] [data-load]`);
        if (loadEl) scopeAnimate(loadEl, { scaleX: node.load }, { duration: 0 });
      });

      return;
    }

    runIdRef.current += 1;
    const thisRun = runIdRef.current;
    stopUpdateAnimations();

    const board = scope.current;
    if (!board) return;

    const speed = state.speed;
    const slowEff = effective("slowinout", state.values.slowinout, state.modes.slowinout);
    const ovlEff = effective("overlap", state.values.overlap, state.modes.overlap);
    const exagEff = effective("exaggeration", state.values.exaggeration, state.modes.exaggeration);

    const updateMs = DATAVIZ.updateMs / speed;
    const ease = easeForCurve(slowEff.curve);
    const staggerMs = state.modes.overlap === "mechanical" ? 0 : ovlEff.delayPerLevel / 4;

    // KPI number animations
    prev.kpis.forEach((_, i) => {
      const target = next.kpis[i];
      const valueEl = valueRefs.current[prev.kpis[i].id];
      if (!valueEl) return;

      const anim = motionAnimate(prev.kpis[i].value, target.value, {
        duration: updateMs / 1000,
        ease,
        onUpdate: (v) => {
          if (runIdRef.current !== thisRun) return;
          valueEl.textContent = formatKpi({ ...target, value: v });
        },
      });
      pushUpdateAnimation(anim);
    });

    // Bars
    prev.bars.forEach((_, i) => {
      const newScale = next.bars[i].value / BAR_MAX;
      const barEl = board.querySelector<HTMLElement>(`[data-bar="${i}"]`);
      if (!barEl) return;
      const delay = (i * staggerMs) / speed / 1000;
      const anim = scopeAnimate(barEl, { scaleY: newScale }, { duration: updateMs / 1000, delay, ease });
      pushUpdateAnimation(anim);
    });

    // Line morph
    if (linePathRef.current) {
      const oldPath = lineToPath(prev.line);
      const newPath = lineToPath(next.line);
      const setAnim = scopeAnimate(linePathRef.current, { d: oldPath }, { duration: 0 });
      pushUpdateAnimation(setAnim);
      const anim = scopeAnimate(linePathRef.current, { d: newPath }, { duration: updateMs / 1000, ease });
      pushUpdateAnimation(anim);
    }

    // Hot node pop
    const hotNode = next.nodes.find((n) => n.id === next.hot);
    if (hotNode) {
      const popScale = state.modes.exaggeration === "mechanical"
        ? 1
        : 1 + (exagEff.push - 1) * (1 - exagEff.pullBack / 100) * 0.3;
      const hotEl = board.querySelector<HTMLElement>(`[data-node-id="${hotNode.id}"] [data-node-pop]`);
      if (hotEl) {
        const keyframes = state.modes.anticipation === "mechanical"
          ? [1, popScale, 1]
          : [1, 0.97, popScale, 1];
        const times = state.modes.anticipation === "mechanical"
          ? [0, 0.35, 1]
          : [0, 0.2, 0.55, 1];
        const anim = scopeAnimate(hotEl, { scale: keyframes }, { duration: updateMs / 1000, ease, times });
        pushUpdateAnimation(anim);
      }
    }

    // Load bars scaleX
    next.nodes.forEach((node) => {
      const loadEl = board.querySelector<HTMLElement>(`[data-node-id="${node.id}"] [data-load]`);
      if (loadEl) {
        const anim = scopeAnimate(loadEl, { scaleX: node.load }, { duration: updateMs / 1000, ease });
        pushUpdateAnimation(anim);
      }
    });
  }

  return (
    <section aria-labelledby="dash-h" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 id="dash-h" className="text-sm font-medium">
            数据大屏动效
          </h2>
          <span className="rounded-full bg-surface-raised px-2 py-0.5 text-xs text-muted-foreground">
            示例数据
          </span>
        </div>
        <button
          type="button"
          onClick={handleUpdate}
          className="h-9 px-3 rounded-full bg-brand text-brand-foreground text-sm font-medium pointer-coarse:h-11 active:scale-[0.96] transition-[scale] duration-150 ease-out"
        >
          Update data
        </button>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] items-start gap-4">
        <div ref={scope} className="rounded-2xl bg-surface p-3 grid gap-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {snap.kpis.map((kpi) => (
              <div
                key={kpi.id}
                data-kpi
                data-kpi-id={kpi.id}
                className="rounded-xl bg-surface-inset p-3"
              >
                <div className="text-xs text-muted-foreground">{kpi.label}</div>
                <span
                  ref={(el) => {
                    valueRefs.current[kpi.id] = el;
                  }}
                  className="text-2xl font-semibold tabular-nums font-mono"
                >
                  {initialTextRef.current?.[kpi.id] ?? formatKpi(kpi)}
                </span>
                <div className={`text-xs tabular-nums ${tick > 0 ? (kpi.delta >= 0 ? "text-brand" : "text-muted-foreground") : "invisible"}`}>
                  {`${kpi.delta >= 0 ? "+" : "−"}${Math.abs(kpi.delta).toFixed(1)}%`}
                </div>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface-inset p-3">
              <div className="flex h-32 items-end gap-2">
                {snap.bars.map((bar, i) => (
                  <div key={bar.label} className="flex h-full flex-1 flex-col items-center gap-1">
                    <div
                      data-bar={i}
                      className="w-full max-w-8 flex-1 rounded-t-md bg-brand"
                      style={{ transformOrigin: "bottom" }}
                    />
                    <span className="text-xs text-muted-foreground">{bar.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-surface-inset p-3">
              <svg viewBox="0 0 240 120" preserveAspectRatio="none" className="w-full h-32">
                <path
                  ref={linePathRef}
                  data-line-path
                  d={initialLineRef.current}
                  fill="none"
                  stroke="currentColor"
                  className="stroke-brand"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  pathLength={1}
                  style={{
                    strokeDasharray: reduced ? undefined : 1,
                    strokeDashoffset: reduced ? undefined : 0,
                  }}
                />
              </svg>
            </div>
          </div>

          <div className="relative h-56 rounded-xl bg-surface-inset overflow-hidden" aria-hidden="true">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {EDGES.map((edge) => {
                const from = snap.nodes.find((n) => n.id === edge.from);
                const to = snap.nodes.find((n) => n.id === edge.to);
                if (!from || !to) return null;
                const p1 = nodePosition(from);
                const p2 = nodePosition(to);
                return (
                  <line
                    key={`${edge.from}-${edge.to}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="currentColor"
                    className="stroke-border"
                    strokeWidth="1"
                  />
                );
              })}
            </svg>

            {snap.nodes.map((node) => {
              const pos = nodePosition(node);
              return (
                <div
                  key={node.id}
                  data-node-id={node.id}
                  className="absolute -mt-4 flex w-0 justify-center"
                  style={{
                    insetInlineStart: `${pos.x}%`,
                    top: `${pos.y}%`,
                  }}
                >
                  <div
                    data-node-pop
                    className="relative flex h-8 items-center gap-2 rounded-full border border-border bg-surface-inset px-3 text-xs whitespace-nowrap"
                  >
                    <span>{node.label}</span>
                    <span
                      className="block h-1 w-8 origin-left bg-brand"
                      data-load
                      style={{ transformOrigin: "left" }}
                    />
                  </div>
                </div>
              );
            })}

            <ul className="sr-only">
              {snap.nodes.map((node) => (
                <li key={node.id}>
                  {node.label}: {Math.round(node.load * 100)}%
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="rounded-2xl bg-surface p-3">
          <h3 className="text-sm font-medium mb-3">Principles</h3>
          <div className="space-y-3">
            {([
              { id: "anticipation", name: "Anticipation", paramKey: "offset" },
              { id: "overlap", name: "Follow through & overlap", paramKey: "delayPerLevel" },
              { id: "slowinout", name: "Slow in & slow out", paramKey: "curve" },
              { id: "exaggeration", name: "Exaggeration", paramKey: "push" },
            ] as const).map(({ id, name, paramKey }) => {
              const param = getParam(id, paramKey);
              const mode = state.modes[id];
              return (
                <div key={id} className="rounded-xl bg-surface-inset p-3">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-sm text-pretty">{name}</span>
                    <div className="shrink-0">
                      <ModeToggle
                        label={`${name} mode`}
                        value={mode}
                        onChange={(m) => {
                          onMode(id, m);
                          scheduleReplay();
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-2">
                    <Slider
                      id={`dash-${id}-${paramKey}`}
                      label={param.label}
                      value={state.values[id][paramKey]}
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      unit={paramKey === "curve" ? "curve" : param.unit}
                      onChange={(v) => {
                        onValue(id, paramKey, v);
                        scheduleReplay();
                      }}
                      disabled={mode === "mechanical"}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </section>
  );
}
