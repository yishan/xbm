import { useAnimate } from "motion/react";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import type { PrincipleId } from "./guidance";
import { PRINCIPLES, EASE } from "./guidance";
import type { Mode } from "./state";

export type StageProps = {
  values: Record<string, number>;
  mode: Mode;
  replay: number;
  speed: number;
  reduced: boolean;
};

export const STAGES: Record<PrincipleId, (p: StageProps) => ReactElement> = {
  squash: SquashStage,
  anticipation: AnticipationStage,
  staging: StagingStage,
  pose: PoseStage,
  overlap: OverlapStage,
  slowinout: SlowInOutStage,
  arc: ArcStage,
  secondary: SecondaryStage,
  timing: TimingStage,
  exaggeration: ExaggerationStage,
  solid: SolidStage,
  appeal: AppealStage,
};

function useStageSize(scope: { current: HTMLDivElement | null }): number {
  const [size, setSize] = useState(0);

  useEffect(() => {
    const el = scope.current;
    if (!el) return;

    let timer: number | undefined;
    let lastWidth = el.clientWidth;

    const handleResize = () => {
      const width = el.clientWidth;
      if (width === lastWidth) return;
      lastWidth = width;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setSize((s) => s + 1), 150);
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(el);

    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
    };
  }, [scope]);

  return size;
}

export function effective(
  id: PrincipleId,
  values: Record<string, number>,
  mode: Mode
): Record<string, number> {
  if (mode !== "mechanical") return values;

  const principle = PRINCIPLES.find((p) => p.id === id);
  if (!principle) return values;

  const result = { ...values };
  for (const param of principle.params) {
    result[param.key] = param.mechanical;
  }
  return result;
}

function SquashStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("squash", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const subject = ".squash-subject";
        const totalMs = v.duration / speed;
        const fallMs = totalMs * 0.45;
        const impactMs = totalMs * 0.12;
        const settleMs = totalMs - fallMs - impactMs;
        const a = v.amount / 100;

        await animate(subject, { y: -72, scaleY: 1, scaleX: 1 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(subject, { y: 0, scaleY: 1, scaleX: 1 }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        if (mode === "mechanical" || a === 0) {
          const fall = animate(subject, { y: 0 }, {
            duration: totalMs / 1000,
            ease: "linear",
          });
          await fall.finished.catch(() => {});
          if (cancelled) return;
          return;
        }

        const fall = animate(subject, {
          y: 0,
          scaleY: 1 + a / 2,
          scaleX: 1 - a / 4,
        }, {
          duration: fallMs / 1000,
          ease: [0.55, 0, 1, 0.45],
        });
        await fall.finished.catch(() => {});
        if (cancelled) return;

        const impact = animate(subject, {
          scaleY: 1 - a,
          scaleX: 1 + a,
        }, {
          duration: impactMs / 1000,
          ease: "linear",
        });
        await impact.finished.catch(() => {});
        if (cancelled) return;

        const settle = animate(subject, {
          y: -28,
          scaleY: 1,
          scaleX: 1,
        }, {
          duration: settleMs / 1000,
          ease: "easeOut",
        });
        await settle.finished.catch(() => {});
        if (cancelled) return;

        const finalLand = animate(subject, {
          y: 0,
          scaleY: 1,
          scaleX: 1,
        }, {
          duration: settleMs / 1000,
          ease: "easeOut",
        });
        await finalLand.finished.catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset" aria-hidden="true">
      <div
        className={`squash-subject absolute inset-x-0 mx-auto bottom-6 size-8 rounded-full ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
    </div>
  );
}

function AnticipationStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("anticipation", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const subject = ".anticipation-subject";
        const travel = Math.max(0, scope.current.clientWidth - 44 - 48);
        const mainMs = 400 / speed;
        const windupMs = (v.windup / 100) * mainMs;

        await animate(subject, { x: 0 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(subject, { x: travel }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        if (mode === "mechanical" || v.offset === 0 || v.windup === 0) {
          const c = animate(subject, { x: travel }, {
            duration: mainMs / 1000,
            ease: mode === "mechanical" ? "linear" : EASE.enter,
          });
          await c.finished.catch(() => {});
          if (cancelled) return;
          return;
        }

        const back = animate(subject, { x: -v.offset }, {
          duration: windupMs / 1000,
          ease: "easeOut",
        });
        await back.finished.catch(() => {});
        if (cancelled) return;

        const forward = animate(subject, { x: travel }, {
          duration: mainMs / 1000,
          ease: EASE.enter,
        });
        await forward.finished.catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset" aria-hidden="true">
      <div
        className={`anticipation-subject absolute start-6 top-0 bottom-0 my-auto h-7 w-11 rounded-lg ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
    </div>
  );
}

function StagingStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("staging", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const dim = 1 - v.dim / 100;
        const focusScale = v.focusScale;

        await Promise.all(
          Array.from({ length: 5 }, (_, i) =>
            animate(`.staging-subject-${i}`, { opacity: 0, scale: 0.92 }, { duration: 0 }).finished.catch(() => {})
          )
        );
        if (cancelled) return;

        if (reduced) {
          await Promise.all(
            Array.from({ length: 5 }, (_, i) => {
              const endOpacity = i === 2 ? 1 : dim;
              const endScale = i === 2 ? focusScale : dim === 1 ? 1 : 0.92;
              return animate(`.staging-subject-${i}`, { opacity: endOpacity, scale: endScale }, { duration: 0 }).finished.catch(() => {});
            })
          );
          if (cancelled) return;
          return;
        }

        const durationMs = 300 / speed;
        const staggerMs = mode === "mechanical" ? 0 : 30 / speed;

        const animations = Array.from({ length: 5 }, (_, i) => {
          const isFocus = i === 2;
          const endOpacity = isFocus ? 1 : dim;
          const endScale = isFocus ? focusScale : dim === 1 ? 1 : 0.92;
          const delay = staggerMs * (mode === "mechanical" ? 0 : i === 2 ? 0 : i > 2 ? i - 1 : i + 1);

          return animate(`.staging-subject-${i}`, {
            opacity: endOpacity,
            scale: endScale,
          }, {
            duration: durationMs / 1000,
            delay: delay / 1000,
            ease: mode === "mechanical" ? "linear" : EASE.standard,
          }).finished.catch(() => {});
        });
        await Promise.all(animations);
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset flex items-center justify-center gap-4" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          className={`staging-subject-${i} size-6 rounded-full ${
            mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
          }`}
        />
      ))}
    </div>
  );
}

function PoseStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("pose", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const subject = ".pose-subject";
        const travel = Math.max(0, scope.current.clientWidth - 32 - 48);

        await animate(subject, { x: 0 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(subject, { x: travel }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        if (mode === "mechanical") {
          const c = animate(subject, { x: travel }, {
            duration: 400 / speed / 1000,
            ease: "linear",
          });
          await c.finished.catch(() => {});
          if (cancelled) return;
        } else {
          const mass = speed < 1 ? 1 / (speed * speed) : 1;
          const spring = {
            type: "spring",
            stiffness: v.stiffness,
            damping: v.damping,
            mass,
          } as const;

          const c = animate(subject, { x: travel }, spring);
          await c.finished.catch(() => {});
          if (cancelled) return;
        }
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset" aria-hidden="true">
      <div
        className={`pose-subject absolute start-6 top-0 bottom-0 my-auto size-8 rounded-lg ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
    </div>
  );
}

function OverlapStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("overlap", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const travel = Math.max(0, scope.current.clientWidth - 64 - 48);

        await Promise.all(
          Array.from({ length: 3 }, (_, i) =>
            animate(`.overlap-subject-${i}`, { x: 0 }, { duration: 0 }).finished.catch(() => {})
          )
        );
        if (cancelled) return;

        if (reduced) {
          await Promise.all(
            Array.from({ length: 3 }, (_, i) =>
              animate(`.overlap-subject-${i}`, { x: travel * 0.7 }, { duration: 0 }).finished.catch(() => {})
            )
          );
          if (cancelled) return;
          return;
        }

        const durationMs = 420 / speed;
        const staggerMs = mode === "mechanical" ? 0 : v.delayPerLevel / speed;
        const settleMs = 180 / speed;
        const targetX = travel * 0.7;

        const runBar = async (i: number) => {
          const delaySec = (i * staggerMs) / 1000;

          if (v.settle > 0 && mode !== "mechanical") {
            const overshootX = targetX * (1 + v.settle / 100);
            const first = animate(`.overlap-subject-${i}`, { x: overshootX }, {
              duration: durationMs / 1000,
              delay: delaySec,
              ease: EASE.standard,
            });
            await first.finished.catch(() => {});
            if (cancelled) return;

            const settle = animate(`.overlap-subject-${i}`, { x: targetX }, {
              duration: settleMs / 1000,
              ease: "easeOut",
            });
            await settle.finished.catch(() => {});
            if (cancelled) return;
          } else {
            const c = animate(`.overlap-subject-${i}`, { x: targetX }, {
              duration: durationMs / 1000,
              delay: mode === "mechanical" ? 0 : delaySec,
              ease: mode === "mechanical" ? "linear" : EASE.standard,
            });
            await c.finished.catch(() => {});
            if (cancelled) return;
          }
        };

        await Promise.all(Array.from({ length: 3 }, (_, i) => runBar(i)));
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  const widths = [64, 48, 32];

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset flex flex-col items-start justify-center gap-2 px-6" aria-hidden="true">
      {widths.map((w, i) => (
        <div
          key={i}
          className={`overlap-subject-${i} h-2.5 rounded-full ${
            mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
          }`}
          style={{ width: w }}
        />
      ))}
    </div>
  );
}

function SlowInOutStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("slowinout", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const travel = Math.max(0, scope.current.clientWidth - 24 - 48);
        const durationMs = v.duration / speed;

        let motionEase: "linear" | [number, number, number, number] = "linear";
        if (v.curve === 0) motionEase = EASE.standard;
        else if (v.curve === 1) motionEase = EASE.enter;
        else if (v.curve === 2) motionEase = EASE.exit;
        else if (v.curve === 3) motionEase = EASE.overshoot;
        else motionEase = "linear";

        await animate(".slowinout-subject", { x: 0 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(".slowinout-subject", { x: travel }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        const c = animate(".slowinout-subject", { x: travel }, {
          duration: durationMs / 1000,
          ease: motionEase,
        });
        await c.finished.catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  function bezierPath(p: [number, number, number, number]): string {
    const [x1, y1, x2, y2] = p;
    return `M 0 48 C ${x1 * 48} ${48 - y1 * 48}, ${x2 * 48} ${48 - y2 * 48}, 48 0`;
  }

  const ease =
    v.curve === 0 ? EASE.standard :
    v.curve === 1 ? EASE.enter :
    v.curve === 2 ? EASE.exit :
    v.curve === 3 ? EASE.overshoot :
    null;

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset" aria-hidden="true">
      <svg width="48" height="48" viewBox="0 0 48 48" className="absolute top-3 end-3 text-muted-foreground" aria-hidden="true">
        <path
          d={ease ? bezierPath(ease) : "M 0 48 L 48 0"}
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
      </svg>
      <div className="absolute inset-x-6 top-1/2 h-0.5 -mt-px bg-border" />
      <div
        className={`slowinout-subject absolute start-6 top-0 bottom-0 my-auto size-6 rounded-full ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
    </div>
  );
}

function ArcStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("arc", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const travel = Math.max(0, scope.current.clientWidth - 24 - 48);
        const durationMs = v.duration / speed;

        const times = Array.from({ length: 9 }, (_, i) => i / 8);
        const xValues = times.map((t) => travel * t);
        const yValues = times.map((t) => -(v.height / 100) * travel * Math.sin(Math.PI * t));

        await animate(".arc-subject", { x: 0, y: 0 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(".arc-subject", { x: travel, y: 0 }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        const c = animate(
          ".arc-subject",
          {
            x: xValues,
            y: yValues,
          },
          {
            duration: durationMs / 1000,
            ease: mode === "mechanical" ? "linear" : EASE.standard,
          }
        );
        await c.finished.catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset" aria-hidden="true">
      <div
        className={`arc-subject absolute start-6 bottom-8 size-6 rounded-full ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
    </div>
  );
}

function SecondaryStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("secondary", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const ampDeg = (v.amplitude / 100) * 40;
        const lagMs = v.lag / speed;

        await Promise.all([
          animate(".primary-block", { scale: 1 }, { duration: 0 }).finished.catch(() => {}),
          animate(".secondary-dot", { rotate: 0 }, { duration: 0 }).finished.catch(() => {}),
        ]);
        if (cancelled) return;

        if (reduced) {
          await Promise.all([
            animate(".primary-block", { scale: 1 }, { duration: 0 }).finished.catch(() => {}),
            animate(".secondary-dot", { rotate: 0 }, { duration: 0 }).finished.catch(() => {}),
          ]);
          if (cancelled) return;
          return;
        }

        const primaryDurationMs = 360 / speed;
        const secondaryDurationMs = 420 / speed;

        const primaryKeyframes = [1, 1.08, 1];
        const primaryTimes = [0, 0.5, 1];

        const main = animate(
          ".primary-block",
          { scale: primaryKeyframes },
          {
            duration: primaryDurationMs / 1000,
            ease: mode === "mechanical" ? "linear" : EASE.overshoot,
            times: primaryTimes,
          }
        );

        const tagAnimation =
          mode === "mechanical" || v.amplitude === 0
            ? animate(".secondary-dot", { rotate: 0 }, {
                duration: secondaryDurationMs / 1000,
                ease: "linear",
              })
            : animate(".secondary-dot", { rotate: [0, ampDeg, -ampDeg, ampDeg, -ampDeg, 0] }, {
                duration: secondaryDurationMs / 1000,
                ease: "linear",
                times: [0, 0.2, 0.4, 0.6, 0.8, 1],
                delay: lagMs / 1000,
              });

        await Promise.all([main.finished, tagAnimation.finished]).catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset flex items-center justify-center">
      <div className="relative">
        <div
          className={`primary-block relative h-10 w-16 rounded-lg ${
            mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
          }`}
        >
          <div
            className={`secondary-dot absolute -top-3.5 end-3 ${
              mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
            }`}
            style={{
              width: 3,
              height: 14,
              borderRadius: 9999,
              transformOrigin: "50% 100%",
            }}
          >
            <div
              className={`absolute left-1/2 top-0 size-2 -translate-x-1/2 rounded-full ${
                mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function TimingStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("timing", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const travel = Math.max(0, scope.current.clientWidth - 40 - 48);

        const heavyMs = (v.baseMs * v.mass) / speed;
        const lightMs = mode === "mechanical" ? v.baseMs / speed : (v.baseMs * 0.5) / speed;

        await Promise.all([
          animate(".timing-heavy", { x: 0 }, { duration: 0 }).finished.catch(() => {}),
          animate(".timing-light", { x: 0 }, { duration: 0 }).finished.catch(() => {}),
        ]);
        if (cancelled) return;

        if (reduced) {
          await Promise.all([
            animate(".timing-heavy", { x: travel }, { duration: 0 }).finished.catch(() => {}),
            animate(".timing-light", { x: travel }, { duration: 0 }).finished.catch(() => {}),
          ]);
          return;
        }

        const heavy = animate(".timing-heavy", { x: travel }, {
          duration: heavyMs / 1000,
          ease: mode === "mechanical" ? "linear" : EASE.standard,
        });
        const light = animate(".timing-light", { x: travel }, {
          duration: lightMs / 1000,
          ease: mode === "mechanical" ? "linear" : EASE.standard,
        });

        await Promise.all([heavy.finished, light.finished]).catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset" aria-hidden="true">
      <div
        className={`timing-heavy absolute start-6 top-10 size-10 rounded-full ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
      <div
        className={`timing-light absolute start-6 top-24 size-5 rounded-full ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        }`}
      />
    </div>
  );
}

function ExaggerationStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("exaggeration", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const peak = 1 + (v.push - 1) * (1 - v.pullBack / 100);

        await animate(".exaggeration-subject", { scale: 0.95, opacity: 0 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(".exaggeration-subject", { scale: peak, opacity: 1 }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        const durationMs = 420 / speed;
        const scalePoints = [0.95, peak, 1];
        const scaleTimes = [0, 0.45, 1];

        const c = animate(
          ".exaggeration-subject",
          {
            scale: scalePoints,
            opacity: [0, 1, 1],
          },
          {
            duration: durationMs / 1000,
            ease: mode === "mechanical" ? "linear" : EASE.standard,
            times: scaleTimes,
          }
        );
        await c.finished.catch(() => {});
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset flex items-center justify-center" aria-hidden="true">
      <div
        className={`exaggeration-subject size-12 rounded-full ${
          mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
        } inline-grid place-items-center`}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-brand-foreground" aria-hidden="true">
          <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

function SolidStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("solid", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const volumeKeep = v.volumeKeep / 100;
        const dipScaleY = 1 - 0.06 * (1 - volumeKeep);

        await animate(".solid-card", { rotateY: 0, scaleY: 1, scaleX: 1, opacity: 1 }, { duration: 0 }).finished.catch(() => {});
        if (cancelled) return;

        if (reduced) {
          await animate(".solid-card", {
            scaleX: 1,
            rotateY: mode === "mechanical" ? 0 : 180,
            scaleY: 1,
            opacity: 1,
          }, { duration: 0 }).finished.catch(() => {});
          return;
        }

        if (mode === "mechanical") {
          const first = animate(".solid-card", { scaleX: 0 }, {
            duration: 300 / speed / 1000,
            ease: "linear",
          });
          await first.finished.catch(() => {});
          if (cancelled) return;

          const second = animate(".solid-card", { scaleX: 1 }, {
            duration: 300 / speed / 1000,
            ease: "linear",
          });
          await second.finished.catch(() => {});
          if (cancelled) return;
        } else {
          const rotateKeyframes = [0, 180];
          const scaleYKeyframes = [1, dipScaleY, 1];
          const times = [0, 0.5, 1];

          const c = animate(
            ".solid-card",
            {
              rotateY: rotateKeyframes,
              scaleY: scaleYKeyframes,
            },
            {
              duration: 600 / speed / 1000,
              ease: EASE.standard,
              times,
            }
          );
          await c.finished.catch(() => {});
          if (cancelled) return;
        }
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset flex items-center justify-center" aria-hidden="true">
      <div style={{ perspective: mode === "mechanical" ? 0 : v.perspective }}>
        <div
          className={`solid-card relative size-18 rounded-lg ${
            mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
          }`}
          style={{ transformStyle: "preserve-3d", backfaceVisibility: "hidden" }}
        >
          <div className="absolute inset-0 rounded-lg bg-brand" style={{ backfaceVisibility: "hidden" }} />
          <div
            className="absolute inset-0 rounded-lg bg-surface-raised border border-border"
            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          />
        </div>
      </div>
    </div>
  );
}

function AppealStage({ values, mode, replay, speed, reduced }: StageProps): ReactElement {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const v = effective("appeal", values, mode);
  const size = useStageSize(scope);

  useEffect(() => {
    if (!scope.current) return;

    let cancelled = false;

    async function run() {
      try {
        const baseDurationMs = 320 / speed;
        const baseEase = EASE.enter;
        const baseStaggerMs = 50 / speed;
        const chaoticDurations = [180, 520, 260, 700].map((ms) => ms / speed);
        const chaoticEases: ("linear" | [number, number, number, number])[] = [
          "linear",
          [0.9, 0, 1, 1],
          "linear",
          [0.2, 1.6, 0.6, 1],
        ];

        await Promise.all(
          Array.from({ length: 4 }, (_, i) =>
            animate(`.appeal-tile-${i}`, { y: 12, opacity: 0 }, { duration: 0 }).finished.catch(() => {})
          )
        );
        if (cancelled) return;

        if (reduced) {
          await Promise.all(
            Array.from({ length: 4 }, (_, i) =>
              animate(`.appeal-tile-${i}`, { y: 0, opacity: 1 }, { duration: 0 }).finished.catch(() => {})
            )
          );
          if (cancelled) return;
          return;
        }

        const animations = Array.from({ length: 4 }, (_, i) => {
          const blendDuration = baseDurationMs + (chaoticDurations[i] - baseDurationMs) * (1 - v.consistency / 100);
          const useChaoticEase = i < Math.round(4 * (1 - v.polish / 100));
          const ease = useChaoticEase ? chaoticEases[i] : baseEase;
          const delayMs = mode === "mechanical" ? 0 : i * baseStaggerMs;

          return animate(`.appeal-tile-${i}`, { y: 0, opacity: 1 }, {
            duration: blendDuration / 1000,
            delay: delayMs / 1000,
            ease,
          }).finished.catch(() => {});
        });
        await Promise.all(animations);
        if (cancelled) return;
      } catch {}
    }

    run().catch(() => {});

    return () => {
      cancelled = true;
      scope.animations.forEach((a) => a.stop());
    };
  }, [replay, mode, JSON.stringify(values), speed, reduced, size]);

  return (
    <div ref={scope} className="relative h-40 overflow-hidden rounded-xl bg-surface-inset flex items-center justify-center gap-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className={`appeal-tile-${i} size-7 rounded-md ${
            mode === "mechanical" ? "bg-muted-subject" : "bg-brand"
          }`}
        />
      ))}
    </div>
  );
}
