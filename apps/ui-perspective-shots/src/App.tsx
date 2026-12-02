import { useEffect, useRef, useState } from "react";
import {
  Button,
  Segmented,
  Slider,
  useReducedMotionPref,
  useTheme,
} from "./shot/controls";
import {
  DEFAULTS,
  PARAMS,
  PRESETS,
  SUBJECTS,
  parseHash,
  toHash,
  withPreset,
  withValue,
} from "./shot/params";
import { Stage, stillEntry } from "./shot/stage";
import type { ShotState } from "./shot/params";

export default function App() {
  const [state, setState] = useState<ShotState>(() =>
    parseHash(window.location.hash),
  );
  const reduced = useReducedMotionPref();
  const { dark, toggle } = useTheme();
  const [playing, setPlaying] = useState(true);
  const timeRef = useRef(0);
  const [feedback, setFeedback] = useState<"Copied" | "Copy failed" | null>(
    null,
  );
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const onHashChange = () => setState(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const hash = toHash(state);
    if (hash && hash !== window.location.hash) {
      window.history.replaceState(null, "", hash);
    } else if (!hash && window.location.hash !== "") {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const handleCopyShot = async () => {
    const text = stillEntry(state, timeRef.current, reduced);
    try {
      await navigator.clipboard.writeText(text);
      setFeedback("Copied");
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => setFeedback(null), 1600);
    } catch {
      setFeedback("Copy failed");
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = window.setTimeout(() => setFeedback(null), 1600);
    }
  };

  const handleReset = () => {
    setState({ ...DEFAULTS, values: { ...DEFAULTS.values } });
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-[1400px] px-4 md:px-6">
        <header className="flex items-center justify-between py-4">
          <h1 className="text-[17px] font-semibold tracking-[-0.01em]">
            UI perspective shots
          </h1>
          <button
            type="button"
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            onClick={toggle}
            className="inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-surface pointer-coarse:size-11"
          >
            {dark ? (
              <svg
                aria-hidden="true"
                className="size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                className="size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            )}
          </button>
        </header>

        <main className="grid gap-6 items-start lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex flex-col">
            <Stage
              state={state}
              playing={playing}
              reduced={reduced}
              dark={dark}
              timeRef={timeRef}
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {!reduced && (
                <Button onClick={() => setPlaying((playing) => !playing)}>
                  {playing ? (
                    <>
                      <svg
                        aria-hidden="true"
                        className="size-4"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                      >
                        <rect x="3" y="3" width="3.5" height="10" />
                        <rect x="9.5" y="3" width="3.5" height="10" />
                      </svg>
                      Pause
                    </>
                  ) : (
                    <>
                      <svg
                        aria-hidden="true"
                        className="size-4"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                      >
                        <path d="M4 3.5v9l7-4.5-7-4.5Z" />
                      </svg>
                      Play
                    </>
                  )}
                </Button>
              )}

              <Button onClick={handleCopyShot}>Copy shot</Button>

              {toHash(state) !== "" && (
                <Button onClick={handleReset}>Reset</Button>
              )}

              <span
                aria-live="polite"
                className="text-sm text-muted-foreground min-w-[7ch]"
              >
                {feedback ?? ""}
              </span>
            </div>
          </div>

          <aside className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="subject" className="text-sm">
                Subject
              </label>
              <select
                id="subject"
                className="h-10 w-full rounded-[8px] bg-surface px-3 text-base md:text-sm pointer-coarse:h-11"
                value={state.subject}
                onChange={(event) =>
                  setState((state) => ({
                    ...state,
                    subject: event.target.value as ShotState["subject"],
                  }))
                }
              >
                {SUBJECTS.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <span id="preset-label" className="text-sm">
                Preset
              </span>
              <Segmented
                label="Preset"
                labelledBy="preset-label"
                options={PRESETS}
                value={state.preset}
                onChange={(preset) =>
                  setState((state) => withPreset(state, preset))
                }
              />
            </div>

            {PARAMS.filter((param) => !reduced || param.key !== "drift").map(
              (param) => (
                <Slider
                  key={param.key}
                  param={param}
                  value={state.values[param.key]}
                  onChange={(value) =>
                    setState((state) => withValue(state, param.key, value))
                  }
                />
              ),
            )}
          </aside>
        </main>

        <footer className="mt-12 flex justify-end py-6 text-sm text-muted-foreground">
          <p>
            <a
              href="https://github.com/pritamux/ui-perspective-shots"
              className="inline-flex items-center pointer-coarse:min-h-11 underline underline-offset-2 hover:text-foreground"
            >
              pritamux/ui-perspective-shots
            </a>
            {" · MIT"}
          </p>
        </footer>
      </div>
    </div>
  );
}
