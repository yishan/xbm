import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

import { Playground } from "@/screens/playground";
import { Standby } from "@/screens/standby";
import {
  useTheme,
  useReducedMotionPref,
  IconButton,
} from "@/ui/controls";
import {
  readParams,
  writeParams,
  readSample,
  writeSample,
} from "@/living/params";
import type { Params, SampleId } from "@/living/params";

type View = "playground" | "standby";

const TABS: { id: View; label: string }[] = [
  { id: "playground", label: "调参台" },
  { id: "standby", label: "展屏待机" },
];

function getView(q: URLSearchParams): View {
  return q.get("view") === "standby" ? "standby" : "playground";
}

function readInitialView(): View {
  return getView(new URLSearchParams(window.location.hash.slice(1)));
}

function SunIcon() {
  return (
    <svg
      className="h-[18px] w-[18px]"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="2.5" />
      <path d="M9 1.5v1.8M9 14.7v1.8M1.5 9h1.8M14.7 9h1.8M3.7 3.7l1.3 1.3M13 13l1.3 1.3M3.7 14.3l1.3-1.3M13 5l1.3-1.3" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      className="h-[18px] w-[18px]"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 1.5A6.5 6.5 0 0 0 9 16.5A7 7 0 0 1 9 1.5Z" />
    </svg>
  );
}

export default function App() {
  const { theme, toggle } = useTheme();
  const reduced = useReducedMotionPref();

  const [view, setView] = useState<View>(readInitialView);
  const [params, setParams] = useState<Params>(() =>
    readParams(new URLSearchParams(window.location.hash.slice(1))),
  );
  const [sample, setSample] = useState<SampleId>(() =>
    readSample(new URLSearchParams(window.location.hash.slice(1))),
  );

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const query = new URLSearchParams();
    writeParams(params, query);
    writeSample(sample, query);

    if (view === "standby") {
      query.set("view", "standby");
    }

    const hash = query.toString();
    const url = hash
      ? `${window.location.pathname}${window.location.search}#${hash}`
      : `${window.location.pathname}${window.location.search}`;

    window.history.replaceState(null, "", url);
  }, [params, sample, view]);

  useEffect(() => {
    const handleHashChange = () => {
      const q = new URLSearchParams(window.location.hash.slice(1));
      setView(getView(q));
      setParams(readParams(q));
      setSample(readSample(q));
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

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
      setView(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const screenKey = reduced ? "r" : "m";

  return (
    <div className="min-h-dvh bg-background text-foreground antialiased">
      <header className="flex h-16 items-center gap-4 px-4 md:px-6">
        <h1 className="font-mono text-[15px] font-medium tracking-[-0.02em]">
          Living ASCII
        </h1>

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
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls="panel"
                tabIndex={selected ? 0 : -1}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                className={`h-8 pointer-coarse:min-h-11 rounded-[6px] px-3 text-sm transition-colors duration-150 ease-out ${
                  selected
                    ? "bg-surface-inset text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={() => setView(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <IconButton
          label={
            theme === "dark"
              ? "Switch to light theme"
              : "Switch to dark theme"
          }
          className="ml-auto"
          onClick={toggle}
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </IconButton>
      </header>

      <main id="panel" role="tabpanel" aria-labelledby={`tab-${view}`}>
        {view === "playground" ? (
          <Playground
            params={params}
            sample={sample}
            onChange={setParams}
            onSampleChange={setSample}
            theme={theme}
            reduced={reduced}
            key={screenKey}
          />
        ) : (
          <div className="mx-auto max-w-[1440px] px-4 md:px-6">
            <Standby reduced={reduced} key={screenKey} />
          </div>
        )}
      </main>

      <footer className="flex justify-end px-4 py-6 text-sm text-muted-foreground md:px-6">
        <a
          href="https://github.com/yusen-dev/living-ascii"
          className="underline decoration-from-font underline-offset-2 hover:text-foreground pointer-coarse:inline-block pointer-coarse:py-3"
        >
          living-ascii
        </a>
        <span>{"\u00a0© 2026 Yusen · MIT"}</span>
      </footer>
    </div>
  );
}
