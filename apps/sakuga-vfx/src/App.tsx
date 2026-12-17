import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { readHash, writeHash } from "@/sakuga/params";
import type { Look, Tab } from "@/sakuga/params";
import { AgentScreen } from "@/screens/agent";
import { DeckScreen } from "@/screens/deck";
import { IconButton, useTheme } from "@/ui/controls";

const TAB_OPTIONS: readonly { id: Tab; label: string }[] = [
  { id: "deck", label: "调参台" },
  { id: "agent", label: "Agent 面板" },
];

const TAB_BASE =
  "h-8 pointer-coarse:h-11 shrink-0 rounded-[6px] px-3 text-sm whitespace-nowrap transition-colors duration-150 ease-out motion-reduce:transition-none";

function sameLook(a: Look, b: Look): boolean {
  return (
    a.fx === b.fx &&
    a.spring === b.spring &&
    a.sfx === b.sfx &&
    a.twos === b.twos &&
    a.palette === b.palette &&
    a.accent === b.accent &&
    a.speed === b.speed
  );
}

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>(() => readHash(window.location.hash).tab);
  const [look, setLook] = useState<Look>(() => readHash(window.location.hash).look);

  const { theme, toggle } = useTheme();
  const dark = theme === "dark";

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const hash = writeHash(tab, look);
    const url = hash || window.location.pathname + window.location.search;
    window.history.replaceState(null, "", url);
  }, [tab, look]);

  useEffect(() => {
    const handleHashChange = () => {
      const next = readHash(window.location.hash);
      setTab((prev) => (prev === next.tab ? prev : next.tab));
      setLook((prev) => (sameLook(prev, next.look) ? prev : next.look));
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const shareUrl = useMemo(
    () => window.location.origin + window.location.pathname + writeHash("deck", look),
    [look],
  );

  const handleTabKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

      const current = TAB_OPTIONS.findIndex((option) => option.id === tab);
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const next = (current + delta + TAB_OPTIONS.length) % TAB_OPTIONS.length;

      event.preventDefault();
      setTab(TAB_OPTIONS[next].id);
      tabRefs.current[next]?.focus();
    },
    [tab],
  );

  return (
    /* The vendored controls' back-layer effect canvases overhang their cells. */
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 md:px-6">
        <header className="flex h-16 items-center justify-between gap-2">
          <h1 className="wordmark min-w-0 truncate text-[17px]">Sakuga VFX</h1>

          <div className="flex shrink-0 items-center gap-2">
            <div
              role="tablist"
              aria-label="视图"
              className="inline-flex rounded-[8px] bg-surface p-0.5"
              onKeyDown={handleTabKeyDown}
            >
              {TAB_OPTIONS.map((option, index) => {
                const selected = option.id === tab;

                return (
                  <button
                    key={option.id}
                    type="button"
                    role="tab"
                    id={`tab-${option.id}`}
                    aria-selected={selected}
                    aria-controls={`panel-${option.id}`}
                    tabIndex={selected ? 0 : -1}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    className={`${TAB_BASE} ${
                      selected
                        ? "bg-surface-inset text-foreground ring-1 ring-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => setTab(option.id)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <IconButton label="切换主题" onClick={toggle}>
              {dark ? <SunIcon /> : <MoonIcon />}
            </IconButton>
          </div>
        </header>

        <main
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          className="flex-1 pb-6"
        >
          {tab === "deck" ? (
            <DeckScreen look={look} onLook={setLook} dark={dark} shareUrl={shareUrl} />
          ) : (
            <AgentScreen look={look} dark={dark} onToggleTheme={toggle} />
          )}
        </main>

        <footer className="flex justify-end py-4 pl-14 sm:pl-[150px] text-xs text-muted-foreground">
          <p className="whitespace-nowrap">
            <a
              href="https://github.com/finktheartist/sakuga-vfx"
              className="text-foreground underline-offset-2 hover:underline"
            >
              sakuga-vfx
            </a>
            {" © 2026 Justin Finkelman · MIT"}
          </p>
        </footer>
      </div>
    </div>
  );
}
