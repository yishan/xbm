import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { decodeHash, encodeHash } from "@/lib/state";
import type { AppState } from "@/lib/state";
import { usePageHidden } from "@/lib/hooks";
import { IconButton, useReducedMotionPref, useTheme } from "@/ui/controls";
import { DeckScreen } from "@/screens/deck";
import { AgentScreen } from "@/screens/agent";

type TabId = "deck" | "agent";

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: "deck", label: "调参台" },
  { id: "agent", label: "Agent 控制台" },
];

function withHash(hash: string): string {
  if (!hash) return "";
  return hash.startsWith("#") ? hash : `#${hash}`;
}

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z" />
    </svg>
  );
}

export default function App() {
  const [state, setState] = useState<AppState>(() => decodeHash(window.location.hash));
  const { theme, toggle } = useTheme();
  const pageHidden = usePageHidden();
  const reducedMotion = useReducedMotionPref();
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const activeTab: TabId = state.tab === "agent" ? "agent" : "deck";

  const shareUrl = useMemo(() => {
    const suffix = withHash(encodeHash({ ...state, tab: "deck" }));
    return `${window.location.origin}${window.location.pathname}${suffix}`;
  }, [state]);

  useEffect(() => {
    const suffix = withHash(encodeHash(state));
    const { pathname, search } = window.location;
    history.replaceState(null, "", `${pathname}${search}${suffix}`);
  }, [state]);

  useEffect(() => {
    const sync = () => setState(decodeHash(window.location.hash));
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("page-hidden", Boolean(pageHidden));
    return () => {
      document.documentElement.classList.remove("page-hidden");
    };
  }, [pageHidden]);

  useEffect(() => {
    document.documentElement.classList.toggle("fx-paused", reducedMotion);
    return () => {
      document.documentElement.classList.remove("fx-paused");
    };
  }, [reducedMotion]);

  const selectTab = useCallback((tab: TabId) => {
    setState((prev) => ({ ...prev, tab }));
  }, []);

  const onTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      const { key } = event;
      if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") return;
      event.preventDefault();
      const order: TabId[] = ["deck", "agent"];
      const index = Math.max(0, order.indexOf(activeTab));
      let nextIndex = index;
      if (key === "ArrowLeft") nextIndex = (index - 1 + order.length) % order.length;
      else if (key === "ArrowRight") nextIndex = (index + 1) % order.length;
      else if (key === "Home") nextIndex = 0;
      else nextIndex = order.length - 1;
      const nextTab = order[nextIndex] ?? "deck";
      selectTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    },
    [activeTab, selectTab],
  );

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 md:px-6">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 py-4 md:py-5">
          <h1 className="wordmark">Libraries.dev</h1>
          <div
            role="tablist"
            aria-label="视图"
            className="flex items-center gap-1 rounded-[8px] bg-surface-inset p-1"
          >
            {TABS.map((tab) => {
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[tab.id] = node;
                  }}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={onTabKeyDown}
                  className={`pointer-coarse:min-h-11 rounded-[6px] px-3 py-1.5 text-sm whitespace-nowrap transition-colors duration-150 ease-out motion-reduce:transition-none active:scale-[0.97] ${
                    selected
                      ? "bg-surface-raised text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="ml-auto flex items-center">
            <IconButton label="切换主题" onClick={toggle}>
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </IconButton>
          </div>
        </header>

        <main
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="flex-1 pb-8"
        >
          {activeTab === "deck" ? (
            <DeckScreen state={state} onChange={setState} theme={theme} shareUrl={shareUrl} />
          ) : (
            <AgentScreen state={state} onChange={setState} theme={theme} />
          )}
        </main>

        <footer className="pl-14 sm:pl-[150px] pb-4 pt-6 text-right text-xs text-muted-foreground">
          <a
            href="https://libraries.dev"
            target="_blank"
            rel="noreferrer"
            className="text-foreground underline-offset-2 hover:underline"
          >
            Libraries.dev
          </a>{" "}
          by{" "}
          <a
            href="https://github.com/Jakubantalik"
            target="_blank"
            rel="noreferrer"
            className="text-foreground underline-offset-2 hover:underline"
          >
            Jakub Antalik
          </a>{" "}
          · MIT
        </footer>
      </div>
    </div>
  );
}
