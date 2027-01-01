export type PaletteId = "gold" | "cobalt" | "emerald" | "silver";
export type Theme = "light" | "dark";

export interface Config {
  density: number;   // 0.25..2, default 1
  bloom: number;     // 0..2, default 1
  exposure: number;  // 0.4..2, default 1
  damping: number;   // ms 0..600, default 150
  palette: PaletteId;
  theme: Theme | null; // null = follow system
}

export const DEFAULT_CONFIG: Config = {
  density: 1,
  bloom: 1,
  exposure: 1,
  damping: 150,
  palette: "gold",
  theme: null,
};

export const PALETTES: Record<
  PaletteId,
  { label: string; highlight: string; main: string; deep: string; darkBg: string; lightBg: string }
> = {
  gold: {
    label: "暖金",
    highlight: "#f7e6c4",
    main: "#e7bd64",
    deep: "#a56e36",
    darkBg: "#0e0904",
    lightBg: "#f7f1e6",
  },
  cobalt: {
    label: "钴蓝",
    highlight: "#d6e4ff",
    main: "#4a86e8",
    deep: "#1f3f8a",
    darkBg: "#05080f",
    lightBg: "#f0f4fa",
  },
  emerald: {
    label: "翡翠",
    highlight: "#d5f2e0",
    main: "#3fb87a",
    deep: "#1c6b47",
    darkBg: "#04100a",
    lightBg: "#f0f7f2",
  },
  silver: {
    label: "银白",
    highlight: "#ffffff",
    main: "#cfd4da",
    deep: "#7d8590",
    darkBg: "#0a0b0d",
    lightBg: "#f5f6f7",
  },
};
