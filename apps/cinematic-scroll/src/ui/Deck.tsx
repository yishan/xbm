import type { Ref } from "react";
import { CHAPTERS } from "../timeline";

export type Dir = -1 | 0 | 1;

export interface DeckProps {
  timelineRef: Ref<HTMLInputElement>;
  pctRef: Ref<HTMLSpanElement>;
  playing: Dir;
  reduced: boolean;
  chapter: string;
  onPlayReverse: () => void;
  onTogglePlay: () => void;
  onScrubStart: () => void;
  onScrubEnd: () => void;
  onScrub: (p: number) => void;
  onJumpChapter: (tau: number, instant: boolean) => void;
}

function IconReverse() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M20 5.5v13L9 12z" fill="currentColor" />
      <rect x="4.5" y="5.5" width="2.4" height="13" rx="1" fill="currentColor" />
    </svg>
  );
}

function IconNext() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M4 5.5v13L15 12z" fill="currentColor" />
      <rect x="17.1" y="5.5" width="2.4" height="13" rx="1" fill="currentColor" />
    </svg>
  );
}

function IconPlay() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M8.7 5.2 19 12 8.7 18.8z" fill="currentColor" />
    </svg>
  );
}

function IconPause() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="7" y="5" width="3.6" height="14" rx="1" fill="currentColor" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

export function Deck({
  timelineRef,
  pctRef,
  playing,
  reduced,
  chapter,
  onPlayReverse,
  onTogglePlay,
  onScrubStart,
  onScrubEnd,
  onScrub,
  onJumpChapter,
}: DeckProps) {
  const reverseLabel = reduced ? "上一章" : "倒放";
  const mainLabel = reduced ? "下一章" : playing === 0 ? "播放" : "暂停";

  return (
    <div className="deck" role="group" aria-label="时间轴控制">
      <div className="deck-row">
        <button
          type="button"
          className="btn btn-icon"
          aria-label={reverseLabel}
          title={reverseLabel}
          onClick={onPlayReverse}
        >
          <IconReverse />
        </button>

        <button
          type="button"
          className="btn btn-icon btn-primary"
          aria-label={mainLabel}
          title={mainLabel}
          onClick={onTogglePlay}
        >
          {reduced ? <IconNext /> : playing === 0 ? <IconPlay /> : <IconPause />}
        </button>

        <input
          ref={timelineRef}
          type="range"
          className="timeline"
          min={0}
          max={1000}
          step={1}
          defaultValue={0}
          aria-label="时间轴"
          onPointerDown={onScrubStart}
          onPointerUp={onScrubEnd}
          onPointerCancel={onScrubEnd}
          onLostPointerCapture={onScrubEnd}
          onKeyDown={onScrubStart}
          onKeyUp={onScrubEnd}
          onBlur={onScrubEnd}
          onChange={(e) => onScrub(Number(e.currentTarget.value) / 1000)}
        />

        <span ref={pctRef} className="pct" aria-hidden="true">
          0%
        </span>
      </div>

      <div className="deck-row deck-chapters">
        {CHAPTERS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            aria-current={chapter === c.id ? "step" : undefined}
            onClick={(e) => onJumpChapter(c.tau, e.detail === 0)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
