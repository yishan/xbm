import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";

import {
  ActionButton,
  CopyButton,
  Segmented,
  Slider,
  ToggleSwitch,
} from "../ui/controls";
import type { SegmentedOption } from "../ui/controls";
import {
  CODE_PRESETS,
  THEMES,
  TINTS,
  buildCssSnippet,
  resolveFontPalette,
} from "../data/presets";
import type {
  ColorScheme,
  LabState,
  PresetId,
  ThemeId,
  TintId,
} from "../data/presets";

/* ============================================================
   工具
   ============================================================ */

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* 字号由 .gmh-code-input 通过 --gmh-size 计算（移动端 >= 16px） */
type CodeStyle = CSSProperties & { "--gmh-size"?: string };

/* ============================================================
   常量
   ============================================================ */

const HIGHLIGHT_FAMILY =
  '"Geist Mono Highlight", "Geist Mono Variable", ui-monospace, monospace';
const HIGHLIGHT_BLEND_FAMILY =
  '"Geist Mono Highlight Blend", "Geist Mono Variable", ui-monospace, monospace';
const PLAIN_MONO_FAMILY = '"Geist Mono Variable", ui-monospace, monospace';

const STAGE_TEXTAREA =
  "gmh-code-input block w-full resize-none bg-transparent px-3 py-2.5 text-foreground outline-none focus-visible:outline-2 focus-visible:[outline-offset:-2px] focus-visible:outline-ring";

const STAGE_HEIGHT = "h-[340px] sm:h-[420px] lg:h-[560px]";
const COMPARE_HEIGHT = "h-[240px] sm:h-[320px] lg:h-[500px]";

/* 触控目标：所有视口一律 >= 44px */
const CHIP_BASE =
  "inline-flex min-h-[44px] select-none items-center justify-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium tabular-nums transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100";
/* 中性墨色选中态：洋红只留给唯一主操作「复制 CSS」 */
const CHIP_SELECTED = "border-transparent bg-foreground text-background";
const CHIP_IDLE =
  "border-border bg-surface-inset text-muted-foreground hover:border-border-strong hover:text-foreground";

const BADGE =
  "inline-flex h-6 select-none items-center rounded-full border border-border bg-surface-inset px-2 text-[11px] font-medium text-muted-foreground";

const PANE_CAPTION =
  "select-none px-3 pt-2 font-mono text-[11px] tabular-nums text-muted-foreground";

const STATUS_STRIP =
  "flex flex-wrap select-none items-center gap-x-5 gap-y-1 px-1.5 pb-1 pt-2.5 font-mono text-[11px] tabular-nums text-muted-foreground";

const DECK_GROUP = "flex flex-col gap-3 px-1.5 py-3";

/* 外层卡片 18px，内层阶段区 10px（18 − 8 = 10，配合 p-2 的 8px 内边距） */
const CARD_OUTER =
  "rounded-[18px] border border-border bg-surface p-2 shadow-[var(--shadow-raised)]";
const CARD_INNER = "overflow-hidden rounded-[10px] border border-border bg-stage";

/* ============================================================
   类型
   ============================================================ */

export type LabScreenProps = {
  colorScheme: ColorScheme;
  labState: LabState;
  onChange: (next: LabState) => void;
  onReset: () => void;
  shareUrl: string;
  supportsColrv1: boolean;
};

type CompareMode = "single" | "compare";

type PillOption = { value: string; label: ReactNode };

type PillGroupProps = {
  label: string;
  value: string;
  options: ReadonlyArray<PillOption>;
  onChange: (value: string) => void;
  grid?: boolean;
  className?: string;
};

/* ============================================================
   胶囊单选组（可换行 / 2 列网格）
   ============================================================ */

function PillGroup({
  label,
  value,
  options,
  onChange,
  grid = false,
  className,
}: PillGroupProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasSelected = options.some((option) => option.value === value);

  const move = (direction: 1 | -1) => {
    const index = options.findIndex((option) => option.value === value);
    if (index < 0) return;

    const nextIndex = (index + direction + options.length) % options.length;
    const next = options[nextIndex];
    if (!next) return;

    onChange(next.value);
    refs.current[nextIndex]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      default:
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx(
        grid ? "grid grid-cols-2 gap-1.5" : "flex flex-wrap gap-1.5",
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;

        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (!hasSelected && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cx(CHIP_BASE, selected ? CHIP_SELECTED : CHIP_IDLE)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
   选项
   ============================================================ */

const PRESET_OPTIONS: ReadonlyArray<PillOption> = CODE_PRESETS.map((preset) => ({
  value: preset.id,
  label: preset.label,
}));

const THEME_CHIP_OPTIONS: ReadonlyArray<PillOption> = THEMES.map((theme) => ({
  value: String(theme.id),
  label: (
    <>
      <span className="tabular-nums">{theme.id}</span>
      <span>{theme.label}</span>
    </>
  ),
}));

const TINT_OPTIONS: ReadonlyArray<PillOption> = TINTS.map((tint) => ({
  value: tint.id,
  label: tint.label,
}));

const COMPARE_OPTIONS: ReadonlyArray<SegmentedOption<CompareMode>> = [
  { value: "single", label: "单栏" },
  { value: "compare", label: "对比普通字体" },
];

function formatThemeAxis(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/* ============================================================
   调参台
   ============================================================ */

export function LabScreen({
  colorScheme,
  labState,
  onChange,
  onReset,
  shareUrl,
  supportsColrv1,
}: LabScreenProps) {
  const [compare, setCompare] = useState<CompareMode>("single");
  const [fontSize, setFontSize] = useState<number>(15);
  const [lineHeight, setLineHeight] = useState<number>(1.6);

  const activePreset =
    CODE_PRESETS.find((preset) => preset.id === labState.preset) ??
    CODE_PRESETS[0];
  const [code, setCode] = useState<string>(() => activePreset?.code ?? "");

  useEffect(() => {
    setCode(activePreset?.code ?? "");
  }, [activePreset]);

  const palette = resolveFontPalette(labState.tint, colorScheme, labState.blend);
  const cssSnippet = useMemo(
    () => buildCssSnippet(labState, colorScheme),
    [labState, colorScheme],
  );

  const lineCount = code.split("\n").length;

  const themeValueText = formatThemeAxis(labState.theme);
  const themeLabel =
    THEMES.find((theme) => theme.id === Math.round(labState.theme))?.label ??
    "关闭";
  const weightOnly = labState.theme === 0 && labState.depth === 100;

  const highlightStyle: CodeStyle = {
    fontFamily: labState.blend ? HIGHLIGHT_BLEND_FAMILY : HIGHLIGHT_FAMILY,
    fontVariationSettings: `"THME" ${labState.theme}, "DPTH" ${labState.depth}`,
    fontPalette: palette,
    fontKerning: "none",
    fontSynthesis: "none",
    "--gmh-size": `${fontSize}px`,
    lineHeight,
    tabSize: 2,
  };

  const plainStyle: CodeStyle = {
    fontFamily: PLAIN_MONO_FAMILY,
    "--gmh-size": `${fontSize}px`,
    lineHeight,
    tabSize: 2,
  };

  const setThemeAxis = (value: number) => {
    const snapped = labState.blend ? Math.round(value * 10) / 10 : Math.round(value);
    onChange({ ...labState, theme: snapped as ThemeId });
  };

  const setThemeChip = (value: string) => {
    onChange({ ...labState, theme: Number(value) as ThemeId });
  };

  const setBlend = (blend: boolean) => {
    const theme = blend ? labState.theme : Math.round(labState.theme);
    onChange({ ...labState, blend, theme: theme as ThemeId });
  };

  const setDepth = (depth: number) => {
    onChange({ ...labState, depth });
  };

  const applyWeightOnly = () => {
    onChange({ ...labState, theme: 0 as ThemeId, depth: 100 });
  };

  const setTint = (value: string) => {
    onChange({ ...labState, tint: value as TintId });
  };

  const setPreset = (value: string) => {
    onChange({ ...labState, preset: value as PresetId });
  };

  const fallback = !supportsColrv1 && labState.blend;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-3">
        {fallback ? (
          <p className="flex items-start gap-2 rounded-[18px] border border-border bg-surface px-3 py-2 text-[12px] text-muted-foreground shadow-[var(--shadow-raised)]">
            <svg
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              className="mt-0.5 shrink-0"
            >
              <circle cx="8" cy="8" r="6.25" />
              <path d="M8 5v4.5" />
              <path d="M8 11.5v0.75" />
            </svg>
            <span>当前浏览器不支持 COLRv1 连续混色，已回退至最近预设。</span>
          </p>
        ) : null}

        <section aria-label="代码样张" className={CARD_OUTER}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 pt-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <PillGroup
                label="示例语言"
                value={labState.preset}
                options={PRESET_OPTIONS}
                onChange={setPreset}
              />
              <span className={BADGE}>示例数据</span>
            </div>
            <Segmented
              label="对比模式"
              value={compare}
              options={COMPARE_OPTIONS}
              onChange={setCompare}
            />
          </div>

          {compare === "single" ? (
            <div className={cx(CARD_INNER, "gmh-proof-frame")}>
              <textarea
                value={code}
                onChange={(event) => setCode(event.currentTarget.value)}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                aria-label="代码编辑区"
                className={cx(STAGE_TEXTAREA, "gmh-proof-grid", STAGE_HEIGHT)}
                style={highlightStyle}
              />
            </div>
          ) : (
            <div
              className={cx(
                "gmh-proof-frame grid grid-cols-1 bg-stage md:grid-cols-2",
                CARD_INNER,
              )}
            >
              <div className="flex min-w-0 flex-col border-b border-border md:border-b-0 md:border-r">
                <p className={PANE_CAPTION}>Geist Mono Highlight</p>
                <textarea
                  value={code}
                  onChange={(event) => setCode(event.currentTarget.value)}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  wrap="off"
                  aria-label="代码编辑区（Geist Mono Highlight）"
                  className={cx(
                    STAGE_TEXTAREA,
                    "gmh-proof-grid",
                    COMPARE_HEIGHT,
                  )}
                  style={highlightStyle}
                />
              </div>
              <div className="flex min-w-0 flex-col">
                <p className={PANE_CAPTION}>Geist Mono</p>
                <textarea
                  value={code}
                  onChange={(event) => setCode(event.currentTarget.value)}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  wrap="off"
                  aria-label="对照编辑区（Geist Mono）"
                  className={cx(
                    STAGE_TEXTAREA,
                    "gmh-proof-grid",
                    COMPARE_HEIGHT,
                  )}
                  style={plainStyle}
                />
              </div>
            </div>
          )}

          <div className={STATUS_STRIP}>
            <span>
              THME{" "}
              <span className="text-foreground">
                {themeValueText} · {themeLabel}
              </span>
            </span>
            <span>
              DPTH <span className="text-foreground">{labState.depth}</span>
            </span>
            <span>
              font-palette <span className="text-foreground">{palette}</span>
            </span>
            <span>
              <span className="text-foreground">{code.length}</span> 字符 ·{" "}
              <span className="text-foreground">{lineCount}</span> 行
            </span>
          </div>
        </section>
      </div>

      <aside aria-label="参数控制" className={CARD_OUTER}>
        <div className="flex flex-col divide-y divide-border">
          <div className={DECK_GROUP}>
            <Slider
              id="gmh-theme"
              label="THME 主题"
              value={labState.theme}
              min={0}
              max={6}
              step={labState.blend ? 0.1 : 1}
              onChange={setThemeAxis}
              format={formatThemeAxis}
            />
            <PillGroup
              label="THME 主题块"
              value={String(Math.round(labState.theme))}
              options={THEME_CHIP_OPTIONS}
              onChange={setThemeChip}
            />
          </div>

          <div className="px-1.5 py-3">
            <ToggleSwitch
              id="gmh-blend"
              label="Blend 连续混色"
              checked={labState.blend}
              onChange={setBlend}
            />
          </div>

          <div className={DECK_GROUP}>
            <Slider
              id="gmh-depth"
              label="DPTH 字重层次"
              value={labState.depth}
              min={0}
              max={100}
              step={1}
              onChange={setDepth}
            />
            <button
              type="button"
              aria-pressed={weightOnly}
              onClick={applyWeightOnly}
              className={cx(CHIP_BASE, weightOnly ? CHIP_SELECTED : CHIP_IDLE)}
            >
              <span>纯字重</span>
              <span className="font-mono tabular-nums">(0 / 100)</span>
            </button>
          </div>

          <div className="flex flex-col gap-2 px-1.5 py-3">
            <p className="select-none font-mono text-[11px] text-muted-foreground">
              font-palette
            </p>
            <PillGroup
              label="font-palette 调色板"
              value={labState.tint}
              options={TINT_OPTIONS}
              onChange={setTint}
              grid
            />
          </div>

          <div className={DECK_GROUP}>
            <Slider
              id="gmh-size"
              label="字号"
              value={fontSize}
              min={13}
              max={24}
              step={1}
              onChange={setFontSize}
              format={(value) => `${value} px`}
            />
            <Slider
              id="gmh-line"
              label="行高"
              value={lineHeight}
              min={1.35}
              max={1.9}
              step={0.05}
              onChange={setLineHeight}
              format={(value) => value.toFixed(2)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 px-1.5 py-3">
            <CopyButton
              text={cssSnippet}
              label="复制 CSS"
              copiedLabel="已复制"
              variant="primary"
            />
            <CopyButton text={shareUrl} label="分享链接" copiedLabel="已复制" />
            <ActionButton variant="ghost" onClick={onReset}>
              重置
            </ActionButton>
          </div>
        </div>
      </aside>
    </div>
  );
}
