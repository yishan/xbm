export const TAU_START = 3.2;
export const TAU_END = 22.6;

const S_MAX = 18;
const S_STOPS = [0, 2.5, 3.0, 10.5, 11.1, 18.0] as const;
const TAU_STOPS = [3.2, 5.7, 7.0, 14.5, 15.7, 22.6] as const;

const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export function progressToTau(p: number): number {
  const s = clamp(p, 0, 1) * S_MAX;
  for (let i = 1; i < S_STOPS.length; i++) {
    if (s <= S_STOPS[i]) {
      const s0 = S_STOPS[i - 1];
      const s1 = S_STOPS[i];
      const k = (s - s0) / (s1 - s0);
      return TAU_STOPS[i - 1] + k * (TAU_STOPS[i] - TAU_STOPS[i - 1]);
    }
  }
  return TAU_END;
}

export function tauToProgress(tau: number): number {
  const t = clamp(tau, TAU_START, TAU_END);
  for (let i = 1; i < TAU_STOPS.length; i++) {
    if (t <= TAU_STOPS[i]) {
      const t0 = TAU_STOPS[i - 1];
      const t1 = TAU_STOPS[i];
      const k = (t - t0) / (t1 - t0);
      return (S_STOPS[i - 1] + k * (S_STOPS[i] - S_STOPS[i - 1])) / S_MAX;
    }
  }
  return 1;
}

export interface Chapter {
  id: string;
  label: string;
  tau: number;
}

export const CHAPTERS: Chapter[] = [
  { id: "fan", label: "扇形", tau: 3.2 },
  { id: "wall", label: "光墙", tau: 4.4 },
  { id: "hourglass", label: "沙漏", tau: 14.8 },
  { id: "tube", label: "光管", tau: 17.2 },
  { id: "board", label: "看板", tau: 22.6 },
];

// When each chapter becomes the active one (story-time thresholds, not jump targets).
const CHAPTER_STARTS = [3.2, 3.9, 12.8, 16.0, 19.3] as const;

export function chapterIndexAt(tau: number): number {
  let idx = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    if (tau >= CHAPTER_STARTS[i] - 0.0005) idx = i;
  }
  return idx;
}
