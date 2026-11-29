import type { ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { MotionConfig, useReducedMotion } from "motion/react";
import { PRINCIPLES } from "./lab/guidance";
import type { PrincipleId } from "./lab/guidance";
import { PrincipleCard } from "./lab/card";
import { TopBar } from "./lab/topbar";
import { Dashboard } from "./lab/dashboard";
import {
  DEFAULTS,
  parseHash,
  toHash,
  withValue,
  withMode,
  resetPrinciple,
} from "./lab/state";
import type { LabState, Mode } from "./lab/state";

export default function App(): ReactElement {
  const [state, setState] = useState<LabState>(() => parseHash(window.location.hash));
  const [replayAll, setReplayAll] = useState(0);
  const [dark, setDark] = useState<boolean>(() =>
    document.documentElement.classList.contains("dark"),
  );
  const [toast, setToast] = useState(false);
  const toastTimerRef = useRef<number | undefined>(undefined);

  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const onHashChange = () => setState(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const hash = toHash(state);
    const target = hash || window.location.pathname + window.location.search;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, "", target);
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== undefined) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function handleThemeToggle() {
    const root = document.documentElement;
    const nextDark = !root.classList.contains("dark");

    const style = document.createElement("style");
    style.innerHTML = "*{transition:none!important}";
    document.head.appendChild(style);

    // Force reflow so the transition removal applies before the class change.
    getComputedStyle(document.body).opacity;

    root.classList.toggle("dark", nextDark);
    setDark(nextDark);
    localStorage.setItem("animation-principles-theme", nextDark ? "dark" : "light");

    requestAnimationFrame(() => {
      document.head.removeChild(style);
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      return;
    }

    setToast(true);
    if (toastTimerRef.current !== undefined) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(false);
      toastTimerRef.current = undefined;
    }, 1600);
  }

  function handleReset() {
    setState((s) => ({
      ...DEFAULTS,
      screen: s.screen,
    }));
  }

  function handleValue(id: PrincipleId, key: string, value: number) {
    setState((s) => withValue(s, id, key, value));
  }

  function handleMode(id: PrincipleId, mode: Mode) {
    setState((s) => withMode(s, id, mode));
  }

  const hasChanges = toHash({ ...state, screen: "lab" }) !== "";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-background text-foreground font-sans antialiased">
        <TopBar
          screen={state.screen}
          onScreen={(nextScreen) => setState((s) => ({ ...s, screen: nextScreen }))}
          speed={state.speed}
          onSpeed={(nextSpeed) => setState((s) => ({ ...s, speed: nextSpeed }))}
          onReplay={() => setReplayAll((c) => c + 1)}
          onCopy={handleCopy}
          onReset={hasChanges ? handleReset : null}
          dark={dark}
          onTheme={handleThemeToggle}
        />

        <main className="mx-auto max-w-[1280px] px-4 py-6">
          {state.screen === "lab" ? (
            <section id="screen-lab" role="tabpanel" aria-labelledby="tab-lab">
              <h2 className="sr-only">12 principles</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {PRINCIPLES.map((p) => (
                  <PrincipleCard
                    key={p.id}
                    p={p}
                    values={state.values[p.id]}
                    mode={state.modes[p.id]}
                    speed={state.speed}
                    reduced={reduced}
                    replayAll={replayAll}
                    onValue={(key, value) => handleValue(p.id, key, value)}
                    onMode={(mode) => handleMode(p.id, mode)}
                    onReset={() => setState((s) => resetPrinciple(s, p.id))}
                  />
                ))}
              </div>
            </section>
          ) : (
            <section id="screen-dashboard" role="tabpanel" aria-labelledby="tab-dashboard">
              <Dashboard
                state={state}
                replayAll={replayAll}
                reduced={reduced}
                onValue={handleValue}
                onMode={handleMode}
              />
            </section>
          )}
        </main>

        <footer className="mx-auto max-w-[1280px] px-4 pb-16 pt-2 text-xs text-muted-foreground">
          Principles and numbers from{" "}
          <a
            href="https://github.com/dylantarre/animation-principles"
            className="underline underline-offset-2 hover:text-foreground"
          >
            dylantarre/animation-principles
          </a>{" "}
          · MIT
        </footer>

        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 end-4 rounded-full bg-foreground text-background text-sm px-3 h-9 inline-flex items-center transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none ${
            toast ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1 pointer-events-none"
          }`}
        >
          {toast ? "Link copied" : ""}
        </div>
      </div>
    </MotionConfig>
  );
}
