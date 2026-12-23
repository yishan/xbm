/* ============================================================
   Geist Mono Highlight — 示例数据与实验台状态编解码
   所有片段均为模拟的 示例数据
   ============================================================ */

export type ThemeId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type TintId = "default" | "amber" | "jade" | "vermilion";
export type PresetId = "ts" | "c" | "sql" | "md" | "block";
export type StressCaseId = "block-vs-line" | "prose-vs-code";
export type ColorScheme = "light" | "dark";

export type LabState = {
  theme: ThemeId;
  tint: TintId;
  depth: number;
  blend: boolean;
  preset: PresetId;
};

export type ThemeOption = { id: ThemeId; label: string };
export type TintOption = { id: TintId; label: string };
export type CodePreset = { id: PresetId; label: string; code: string };
export type StressVariant = { id: string; label: string; code: string };
export type StressCase = {
  id: StressCaseId;
  label: string;
  variants: ReadonlyArray<StressVariant>;
};

/* ---------- THME 轴 0..6 ---------- */

export const THEMES: ReadonlyArray<ThemeOption> = [
  { id: 0, label: "关闭" },
  { id: 1, label: "Vercel" },
  { id: 2, label: "Dracula" },
  { id: 3, label: "One Dark" },
  { id: 4, label: "Monokai" },
  { id: 5, label: "Tokyo Night" },
  { id: 6, label: "Mono" },
];

/* Blend 开启时可取一位小数；关闭时对齐到整数主题块 */
export const THEME_RANGE = { min: 0, max: 6 } as const;

/* ---------- 调色板 ---------- */

export const TINTS: ReadonlyArray<TintOption> = [
  { id: "default", label: "默认" },
  { id: "amber", label: "琥珀暖墨" },
  { id: "jade", label: "青瓷墨绿" },
  { id: "vermilion", label: "朱砂印版" },
];

export function resolveFontPalette(
  tint: TintId,
  colorScheme: ColorScheme,
  blend: boolean,
): string {
  if (tint === "default") return colorScheme;
  return blend
    ? `--gmh-blend-${tint}-${colorScheme}`
    : `--gmh-${tint}-${colorScheme}`;
}

/* ---------- CPAL 调色板颜色表 ----------
   与 src/index.css 中的 @font-palette-values 一一对应。
   角色顺序：0 comment / 1 string / 2 number / 3 keyword
             4 operator / 5 function / 6 type / 7 default
   6 个主题块共用同一组 8 色，共 48 项。
*/

type PaletteTintId = Exclude<TintId, "default">;

const PALETTE_ROLE_COUNT = 8;
const PALETTE_BLOCK_COUNT = 6;

const PALETTE_COLORS: Record<PaletteTintId, Record<ColorScheme, ReadonlyArray<string>>> = {
  amber: {
    light: [
      "oklch(0.55 0.04 70)",
      "oklch(0.52 0.14 45)",
      "oklch(0.48 0.16 25)",
      "oklch(0.45 0.15 55)",
      "oklch(0.50 0.12 70)",
      "oklch(0.42 0.12 60)",
      "oklch(0.40 0.13 85)",
      "oklch(0.25 0.02 60)",
    ],
    dark: [
      "oklch(0.62 0.04 70)",
      "oklch(0.80 0.13 70)",
      "oklch(0.78 0.14 40)",
      "oklch(0.85 0.15 85)",
      "oklch(0.75 0.10 70)",
      "oklch(0.82 0.12 60)",
      "oklch(0.88 0.12 95)",
      "oklch(0.92 0.02 85)",
    ],
  },
  jade: {
    light: [
      "oklch(0.55 0.03 170)",
      "oklch(0.48 0.12 165)",
      "oklch(0.50 0.14 185)",
      "oklch(0.42 0.11 160)",
      "oklch(0.50 0.10 175)",
      "oklch(0.44 0.11 170)",
      "oklch(0.40 0.10 155)",
      "oklch(0.25 0.02 170)",
    ],
    dark: [
      "oklch(0.64 0.03 170)",
      "oklch(0.80 0.12 160)",
      "oklch(0.82 0.13 185)",
      "oklch(0.86 0.13 150)",
      "oklch(0.76 0.10 175)",
      "oklch(0.82 0.11 168)",
      "oklch(0.86 0.10 155)",
      "oklch(0.93 0.02 160)",
    ],
  },
  vermilion: {
    light: [
      "oklch(0.56 0.03 40)",
      "oklch(0.50 0.16 30)",
      "oklch(0.48 0.17 20)",
      "oklch(0.45 0.17 35)",
      "oklch(0.52 0.14 30)",
      "oklch(0.44 0.15 40)",
      "oklch(0.40 0.13 15)",
      "oklch(0.24 0.02 40)",
    ],
    dark: [
      "oklch(0.64 0.03 40)",
      "oklch(0.80 0.14 45)",
      "oklch(0.80 0.15 30)",
      "oklch(0.86 0.14 35)",
      "oklch(0.76 0.12 40)",
      "oklch(0.83 0.13 50)",
      "oklch(0.88 0.12 25)",
      "oklch(0.92 0.02 85)",
    ],
  },
};

/* ---------- DPTH 轴 ---------- */

export const DEPTH_RANGE = { min: 0, max: 100, step: 1 } as const;

/* ---------- 代码预设（每行 <= 60 字符） ---------- */

export const CODE_PRESETS: ReadonlyArray<CodePreset> = [
  {
    id: "ts",
    label: "TypeScript",
    code: `// 批量抓取：并发上限 4，失败重试
type Batch<T> = { ok: T[]; failed: number };

const LIMIT = 4;
const RETRY = 3;

async function fetchBatch<T>(
  urls: string[],
): Promise<Batch<T>> {
  const ok: T[] = [];
  let failed = 0;

  for (const group of chunks(urls, LIMIT)) {
    const settled = await Promise.allSettled(
      group.map((u) => request(u, RETRY)),
    );

    for (const item of settled) {
      if (item.status === "fulfilled") {
        ok.push(await item.value.json());
      } else {
        failed += 1;
      }
    }
  }

  return { ok, failed };
}`,
  },
  {
    id: "c",
    label: "C / 配置",
    code: `/* 串口数据帧：固定头 + 变长载荷 */
#include <stdint.h>

#define PKT_HEAD  0xAA55u  /* 帧头 */
#define PKT_MAX   128u     /* 载荷上限 */
#define PKT_TAG   "GMH"    /* 固件代号 */
#define PKT_OK    0x00u
#define PKT_CRC   0x01u    /* 校验失败 */

typedef struct {
  uint16_t head;
  uint8_t  len;
  uint8_t  flags;
  uint8_t  payload[PKT_MAX];
  uint16_t crc;  /* CCITT-16 查表 */
} packet_t;

static inline int packet_valid(const packet_t *p) {
  return p->head == PKT_HEAD && p->len <= PKT_MAX;
}`,
  },
  {
    id: "sql",
    label: "SQL",
    code: `-- 各区域月度销售额 Top 3
WITH monthly AS (
  SELECT region,
         date_trunc('month', sold_at) AS month,
         SUM(amount) AS total
  FROM orders
  WHERE status = 'paid'
    AND sold_at >= DATE '2024-01-01'
  GROUP BY 1, 2
),
ranked AS (
  SELECT region, month, total,
         RANK() OVER (
           PARTITION BY month
           ORDER BY total DESC
         ) AS rn
  FROM monthly
)
SELECT region, month, total
FROM ranked
WHERE rn <= 3
ORDER BY month, rn;`,
  },
  {
    id: "md",
    label: "Markdown",
    code: [
      "# 同步配置说明",
      "",
      "客户端启动时读取 `config.json`，并在 30 秒内完成一次校验。",
      "若服务端返回 `409`，客户端会保留本地副本并稍后重试。",
      "",
      "## 配置示例",
      "",
      "```json",
      "{",
      '  "endpoint": "https://api.example.com/v2",',
      '  "interval": 30,',
      '  "retries": 3,',
      '  "enabled": true',
      "}",
      "```",
      "",
      "- `endpoint`：同步地址，必须为 HTTPS",
      "- `interval`：轮询间隔，单位秒",
    ].join("\n"),
  },
  {
    id: "block",
    label: "块注释边界",
    code: `/* 跨行块注释第一行：字体按行取上下文，
   第二行开始常常丢掉关键字颜色，
   第三行更容易退回默认前景色。 */
const cache = new Map<string, number>();

// 单行注释：每行上下文完整，颜色始终稳定。
const ttl = 60 * 1000; // 单位毫秒

/* 单行块注释也能保住颜色 */ const retry = 3;

// 这里的 const、return、select、true 只是注释文字
const ready = cache.size > 0 && retry > 0;`,
  },
];

/* ---------- 近似词法压力测试 ---------- */

export const STRESS_CASES: ReadonlyArray<StressCase> = [
  {
    id: "block-vs-line",
    label: "块注释 / 单行注释",
    variants: [
      {
        id: "block",
        label: "/* 跨行块注释 */",
        code: `/* 跨行块注释：
   const retry = 3;
   return true;
   以上三行都只是注释文字 */
const ready = true;`,
      },
      {
        id: "line",
        label: "// 单行注释",
        code: `// 单行注释：const retry = 3;
// 单行注释：return true;
// 单行注释：以上三行都只是注释文字
const ready = true;`,
      },
    ],
  },
  {
    id: "prose-vs-code",
    label: "散文 / 代码",
    variants: [
      {
        id: "prose",
        label: "散文中的保留字",
        code: `Return the value: the const and select here are ordinary words.
In plain prose, true, false and class carry no syntax at all.
本周计划：return 一份表单，select 两个方案，const 不可变，true 即成立。`,
      },
      {
        id: "code",
        label: "真实代码",
        code: `const selected = true;

function pick(items: Item[], kind: string): Item | null {
  return items.find((item) => item.class === kind) ?? null;
}`,
      },
    ],
  },
];

/* ---------- 主题卡片样张（每行 <= 36 字符） ---------- */

export const SPECIMEN_SNIPPET = `// 示例数据：mini 计价
type Row = { id: number };
function sum(rows: Row[]): number {
  const base = rows.length + 2;
  return base * 1.5 + "ok".length;
}`;

/* ---------- 能力探测 ---------- */

export function detectColrv1Support(): boolean {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
    return false;
  }
  return CSS.supports("font-tech(color-COLRv1)");
}

/* ---------- 实验台状态 ---------- */

export const DEFAULT_LAB_STATE: LabState = {
  theme: 1,
  tint: "default",
  depth: 100,
  blend: false,
  preset: "ts",
};

const TINT_IDS: ReadonlyArray<string> = ["default", "amber", "jade", "vermilion"];
const PRESET_IDS: ReadonlyArray<string> = ["ts", "c", "sql", "md", "block"];

export function encodeStateToHash(state: LabState): string {
  const params = new URLSearchParams();
  params.set("theme", String(state.theme));
  params.set("tint", state.tint);
  params.set("depth", String(state.depth));
  params.set("blend", state.blend ? "1" : "0");
  params.set("preset", state.preset);
  return params.toString();
}

export function decodeStateFromHash(hash: string): Partial<LabState> {
  const raw = hash.replace(/^[#?]+/, "");
  if (raw.length === 0) return {};

  const params = new URLSearchParams(raw);
  const next: Partial<LabState> = {};

  /* blend 先解析：决定 theme 是保留一位小数还是对齐到整数块 */
  const blendRaw = params.get("blend");
  let blendRequested: boolean | null = null;
  if (blendRaw === "1" || blendRaw === "true") {
    blendRequested = true;
  } else if (blendRaw === "0" || blendRaw === "false") {
    blendRequested = false;
  }
  if (blendRequested !== null) {
    next.blend = blendRequested;
  }

  const themeRaw = params.get("theme");
  if (themeRaw !== null && themeRaw.trim() !== "") {
    const themeValue = Number(themeRaw);
    if (Number.isFinite(themeValue)) {
      const clamped = Math.min(
        THEME_RANGE.max,
        Math.max(THEME_RANGE.min, themeValue),
      );
      const normalized =
        blendRequested === true
          ? Math.round(clamped * 10) / 10
          : Math.round(clamped);
      next.theme = normalized as ThemeId;
    }
  }

  const tintRaw = params.get("tint");
  if (tintRaw !== null && TINT_IDS.includes(tintRaw)) {
    next.tint = tintRaw as TintId;
  }

  const depthRaw = params.get("depth");
  if (depthRaw !== null && depthRaw.trim() !== "") {
    const depth = Number(depthRaw);
    if (Number.isFinite(depth)) {
      next.depth = Math.min(
        DEPTH_RANGE.max,
        Math.max(DEPTH_RANGE.min, Math.round(depth)),
      );
    }
  }

  const presetRaw = params.get("preset");
  if (presetRaw !== null && PRESET_IDS.includes(presetRaw)) {
    next.preset = presetRaw as PresetId;
  }

  return next;
}

/* ---------- CSS 片段生成 ---------- */

function buildOverrideColors(roles: ReadonlyArray<string>): string {
  const rows: string[] = [];

  for (let block = 0; block < PALETTE_BLOCK_COUNT; block += 1) {
    const entries = roles
      .map((color, role) => `${block * PALETTE_ROLE_COUNT + role} ${color}`)
      .join(", ");
    rows.push(`    ${entries}`);
  }

  return `${rows.join(",\n")};`;
}

function buildFontPaletteRule(
  tint: PaletteTintId,
  colorScheme: ColorScheme,
  blend: boolean,
): string {
  const paletteName = resolveFontPalette(tint, colorScheme, blend);
  const family = blend
    ? "Geist Mono Highlight Blend"
    : "Geist Mono Highlight";
  const basePalette = colorScheme === "light" ? 0 : 1;
  const roles = PALETTE_COLORS[tint][colorScheme];

  return [
    `@font-palette-values ${paletteName} {`,
    `  font-family: "${family}";`,
    `  base-palette: ${basePalette};`,
    "  override-colors:",
    buildOverrideColors(roles),
    "}",
  ].join("\n");
}

export function buildCssSnippet(state: LabState, colorScheme: ColorScheme): string {
  const family = state.blend
    ? "Geist Mono Highlight Blend"
    : "Geist Mono Highlight";
  const palette = resolveFontPalette(state.tint, colorScheme, state.blend);

  const fontFace = state.blend
    ? [
        "@font-face {",
        '  font-family: "Geist Mono Highlight Blend";',
        '  src: url("/geist-mono-highlight/fonts/GeistMonoHighlight-Blend.woff2") format("woff2") tech(color-COLRv1);',
        "  font-display: swap;",
        "}",
      ]
    : [
        "@font-face {",
        '  font-family: "Geist Mono Highlight";',
        '  src: url("/geist-mono-highlight/fonts/GeistMonoHighlight.woff2") format("woff2");',
        "  font-display: swap;",
        "}",
      ];

  const lines: string[] = [
    "/* 示例数据：由 Geist Mono Highlight 实验台生成 */",
    ...fontFace,
    "",
  ];

  if (state.tint !== "default") {
    lines.push(
      buildFontPaletteRule(state.tint, colorScheme, state.blend),
      "",
    );
  }

  lines.push(
    "pre, code {",
    `  font-family: "${family}";`,
    `  font-variation-settings: "THME" ${state.theme}, "DPTH" ${state.depth};`,
    `  font-palette: ${palette};`,
    "  font-synthesis: none;",
    "  font-kerning: none;",
    "}",
  );

  return lines.join("\n");
}
