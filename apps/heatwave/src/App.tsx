import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTheme, useReducedMotionPref, IconButton } from "./ui/controls";
import { readPlay, writePlay } from "./heatwave/params";
import type { PlayState } from "./heatwave/params";
import { Playground } from "./screens/playground";
import { Intake } from "./screens/intake";

type View = "playground" | "intake";

type RouteState = {
  view: View;
  play: PlayState;
};

const TABS: readonly { id: View; label: string }[] = [
  { id: "playground", label: "调参台" },
  { id: "intake", label: "大屏热度" },
];

function parseHash(): RouteState {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const view: View = params.get("view") === "intake" ? "intake" : "playground";
  const play = readPlay(params);
  return { view, play };
}

function writeHash(view: View, play: PlayState): void {
  const params = new URLSearchParams();

  if (view === "intake") {
    params.set("view", "intake");
  }

  writePlay(play, params);

  const qs = params.toString();
  const url = qs
    ? `#${qs}`
    : `${window.location.pathname}${window.location.search}`;

  window.history.replaceState(null, "", url);
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const { view, play } = route;
  const { theme, toggle } = useTheme();
  const reduced = useReducedMotionPref();
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    writeHash(view, play);
  }, [view, play]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const handleViewChange = (nextView: View) => {
    setRoute((prev) => ({ ...prev, view: nextView }));
  };

  const handlePlayChange = (nextPlay: PlayState) => {
    setRoute((prev) => ({ ...prev, play: nextPlay }));
  };

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const currentIndex = TABS.findIndex((tab) => tab.id === view);
    let nextIndex = -1;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex >= 0) {
      event.preventDefault();
      handleViewChange(TABS[nextIndex].id);
      tabButtonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="min-h-dvh bg-background text-foreground antialiased">
      <div className="mx-auto max-w-[1440px] px-4 md:px-6">
        <header className="flex items-center gap-4 py-4">
          <h1 className="text-[17px] font-semibold tracking-[-0.01em]">Heatwave</h1>

          <div
            role="tablist"
            aria-label="Screens"
            className="inline-flex rounded-[8px] bg-surface p-0.5"
            onKeyDown={handleTabKeyDown}
          >
            {TABS.map((tab, index) => {
              const selected = tab.id === view;

              return (
                <button
                  type="button"
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  aria-controls="panel"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  ref={(el) => {
                    tabButtonRefs.current[index] = el;
                  }}
                  className={`h-8 pointer-coarse:min-h-11 rounded-[6px] px-3 text-sm transition-colors duration-150 ease-out ${
                    selected
                      ? "bg-surface-inset text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => handleViewChange(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <IconButton
            label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="ml-auto"
            onClick={toggle}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {theme === "dark" ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" />
                </>
              ) : (
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
              )}
            </svg>
          </IconButton>
        </header>

        <main id="panel" role="tabpanel" aria-labelledby={`tab-${view}`}>
          {view === "playground" ? (
            <Playground
              key={reduced ? "r" : "m"}
              state={play}
              onChange={handlePlayChange}
              theme={theme}
              reduced={reduced}
            />
          ) : (
            <Intake
              key={reduced ? "r" : "m"}
              theme={theme}
              reduced={reduced}
            />
          )}
        </main>

        <footer className="mt-10 flex justify-end py-6 text-sm text-muted-foreground">
          <p>
            <a
              href="https://reactbits.dev/backgrounds/heatwave"
              className="underline decoration-from-font underline-offset-2 hover:text-foreground pointer-coarse:inline-block pointer-coarse:py-3"
            >
              React Bits
            </a>
            {" · Heatwave © 2026 David Haz · MIT + Commons Clause"}
          </p>
        </footer>
      </div>
    </div>
  );
}
