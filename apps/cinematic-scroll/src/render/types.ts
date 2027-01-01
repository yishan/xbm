import type { Config, Theme } from "../config";

export interface FrameState {
  tau: number;
  time: number;      // seconds; constant under reduced motion
  intro: number;     // 0..1 growth
  config: Config;
  theme: Theme;
  reduced: boolean;
}

export interface Renderer {
  readonly kind: "webgl2" | "canvas2d";
  resize(width: number, height: number, dpr: number): void; // CSS px
  render(frame: FrameState): void;
  dispose(): void;
}
