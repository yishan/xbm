import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { Segmented } from "../ui/controls";
import type { SegmentedOption } from "../ui/controls";
import {
  SPECIMEN_SNIPPET,
  STRESS_CASES,
  resolveFontPalette,
} from "../data/presets";
import type { ColorScheme, StressVariant, TintId } from "../data/presets";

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

const SECTION_HEADING = "select-none text-[13px] font-semibold text-foreground";
const SECTION = "flex flex-col gap-4";

const BADGE =
  "inline-flex h-6 select-none items-center rounded-full border border-border bg-surface-inset px-2 text-[11px] font-medium text-muted-foreground";

/* 外层卡片 18px，内层代码/标本容器 10px（18 − 8 = 10，配合 p-2） */
const CARD_OUTER =
  "flex min-w-0 flex-col rounded-[18px] border border-border bg-surface p-2 shadow-[var(--shadow-raised)]";
const CARD_INNER = "overflow-hidden rounded-[10px] border border-border bg-stage";

const EDITABLE =
  "gmh-code-input gmh-proof-grid block w-full resize-none bg-transparent px-3 py-2.5 text-foreground outline-none focus-visible:outline-2 focus-visible:[outline-offset:-2px] focus-visible:outline-ring";

const METRIC_ROW =
  "flex items-baseline justify-between gap-3 py-2";

const PANE_CAPTION =
  "select-none px-3 pt-2 font-mono text-[11px] tabular-nums text-muted-foreground";

const PANE_SPECIMEN = "gmh-specimen min-w-0 overflow-x-auto px-3 py-2.5";

/* ============================================================
   类型
   ============================================================ */

export type SpecScreenProps = {
  colorScheme: ColorScheme;
  tint: TintId;
  blend: boolean;
};

type SpecimenCard = {
  id: string;
  label: string;
  theme: number;
  depth: number;
};

type StressCardProps = {
  label: string;
  variants: ReadonlyArray<StressVariant>;
  style: CSSProperties;
};

/* ============================================================
   常量数据
   ============================================================ */

const SPECIMEN_CARDS: ReadonlyArray<SpecimenCard> = [
  { id: "vercel", label: "Vercel", theme: 1, depth: 100 },
  { id: "dracula", label: "Dracula", theme: 2, depth: 100 },
  { id: "one-dark", label: "One Dark", theme: 3, depth: 100 },
  { id: "monokai", label: "Monokai", theme: 4, depth: 100 },
  { id: "tokyo-night", label: "Tokyo Night", theme: 5, depth: 100 },
  { id: "mono", label: "Mono", theme: 6, depth: 100 },
];

/* ============================================================
   压力测试卡片
   ============================================================ */

function StressCard({ label, variants, style }: StressCardProps) {
  const options = useMemo<Array<SegmentedOption<string>>>(
    () => variants.map((variant) => ({ value: variant.id, label: variant.label })),
    [variants],
  );

  const [variantId, setVariantId] = useState<string>(
    () => variants[0]?.id ?? "",
  );
  const active = variants.find((variant) => variant.id === variantId) ?? variants[0];
  const [code, setCode] = useState<string>(() => variants[0]?.code ?? "");

  useEffect(() => {
    setCode(active?.code ?? "");
  }, [active]);

  return (
    <article className={CARD_OUTER}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-2 pt-1">
        <h3 className="select-none text-[12px] font-medium text-foreground">
          {label}
        </h3>
        <Segmented
          label={`${label} 变体`}
          value={variantId}
          options={options}
          onChange={setVariantId}
        />
      </div>
      <div className={CARD_INNER}>
        <textarea
          value={code}
          onChange={(event) => setCode(event.currentTarget.value)}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          aria-label={`${label} 编辑区`}
          className={cx(EDITABLE, "h-[200px]")}
          style={style}
        />
      </div>
    </article>
  );
}

/* ============================================================
   零 JS 实测
   ============================================================ */

export function SpecScreen({ colorScheme, tint, blend }: SpecScreenProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [code, setCode] = useState<string>(SPECIMEN_SNIPPET);
  const [spanNodes, setSpanNodes] = useState<number>(0);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;

    const spans = node.querySelectorAll("span").length;
    const children = node.childElementCount;
    setSpanNodes(spans + children);
  }, [code]);

  const palette = resolveFontPalette(tint, colorScheme, blend);
  const family = blend ? HIGHLIGHT_BLEND_FAMILY : HIGHLIGHT_FAMILY;
  const lineCount = code.split("\n").length;

  const liveStyle: CodeStyle = {
    fontFamily: family,
    fontVariationSettings: '"THME" 1, "DPTH" 100',
    fontPalette: palette,
    fontKerning: "none",
    fontSynthesis: "none",
    "--gmh-size": "14px",
    lineHeight: 1.6,
    tabSize: 2,
  };

  const specimenStyle: CSSProperties = {
    fontFamily: family,
    fontPalette: palette,
    fontKerning: "none",
    fontSynthesis: "none",
    fontSize: "13px",
    lineHeight: 1.6,
  };

  const metrics: ReadonlyArray<{ id: string; label: string; value: string }> = [
    { id: "textarea", label: "<textarea> 节点数", value: "1" },
    { id: "span", label: "语法 <span> 节点", value: String(spanNodes) },
    { id: "chars", label: "字符数", value: String(code.length) },
    { id: "lines", label: "行数", value: String(lineCount) },
  ];

  return (
    <div className="flex flex-col gap-10">
      <section className={SECTION} aria-labelledby="spec-dom-heading">
        <div className="flex items-center gap-2">
          <h2 id="spec-dom-heading" className={SECTION_HEADING}>
            DOM 节点实时检测
          </h2>
          <span className={BADGE}>示例数据</span>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className={CARD_OUTER}>
            <div className={CARD_INNER}>
              <textarea
                ref={textareaRef}
                value={code}
                onChange={(event) => setCode(event.currentTarget.value)}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                rows={7}
                aria-label="示例数据编辑区"
                className={cx(EDITABLE, "min-h-[176px]")}
                style={liveStyle}
              />
            </div>
          </div>

          <dl className="flex flex-col rounded-[18px] border border-border bg-surface p-2 shadow-[var(--shadow-raised)]">
            <div className="flex flex-1 flex-col divide-y divide-border rounded-[10px] border border-border bg-stage px-3">
              {metrics.map((metric) => (
                <div key={metric.id} className={METRIC_ROW}>
                  <dt className="select-none text-[12px] text-muted-foreground">
                    {metric.label}
                  </dt>
                  <dd className="font-mono text-[15px] tabular-nums text-foreground">
                    {metric.value}
                  </dd>
                </div>
              ))}
            </div>
          </dl>
        </div>
      </section>

      <section className={SECTION} aria-labelledby="spec-themes-heading">
        <h2 id="spec-themes-heading" className={SECTION_HEADING}>
          主题与纯字重标本
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SPECIMEN_CARDS.map((card) => (
            <article key={card.id} className={CARD_OUTER}>
              <div className="flex items-baseline justify-between gap-2 px-1.5 pb-2 pt-1">
                <h3 className="select-none text-[12px] font-medium text-foreground">
                  {card.label}
                </h3>
                <span className="select-none font-mono text-[11px] tabular-nums text-muted-foreground">
                  THME {card.theme} · DPTH {card.depth}
                </span>
              </div>
              <pre
                className={cx(
                  "gmh-specimen min-w-0 overflow-x-auto border border-border bg-stage px-3 py-2.5",
                  CARD_INNER,
                )}
                style={{
                  ...specimenStyle,
                  fontVariationSettings: `"THME" ${card.theme}, "DPTH" ${card.depth}`,
                }}
              >
                {code}
              </pre>
            </article>
          ))}

          <article className={cx(CARD_OUTER, "md:col-span-2 xl:col-span-3")}>
            <div className="flex items-baseline justify-between gap-2 px-1.5 pb-2 pt-1">
              <h3 className="select-none text-[12px] font-medium text-foreground">
                纯字重
              </h3>
              <span className="select-none font-mono text-[11px] tabular-nums text-muted-foreground">
                THME 0 · DPTH 100 / 0
              </span>
            </div>
            <div
              className={cx(
                "grid grid-cols-1 bg-stage md:grid-cols-2",
                CARD_INNER,
              )}
            >
              <div className="flex min-w-0 flex-col border-b border-border md:border-b-0 md:border-r">
                <p className={PANE_CAPTION}>纯字重 · THME 0 · DPTH 100</p>
                <pre
                  className={PANE_SPECIMEN}
                  style={{
                    ...specimenStyle,
                    fontVariationSettings: '"THME" 0, "DPTH" 100',
                  }}
                >
                  {code}
                </pre>
              </div>
              <div className="flex min-w-0 flex-col">
                <p className={PANE_CAPTION}>均匀字重 · THME 0 · DPTH 0</p>
                <pre
                  className={PANE_SPECIMEN}
                  style={{
                    ...specimenStyle,
                    fontVariationSettings: '"THME" 0, "DPTH" 0',
                  }}
                >
                  {code}
                </pre>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className={SECTION} aria-labelledby="spec-stress-heading">
        <div className="flex items-center gap-2">
          <h2 id="spec-stress-heading" className={SECTION_HEADING}>
            近似词法压力测试
          </h2>
          <span className={BADGE}>示例数据</span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {STRESS_CASES.map((stressCase) => (
            <StressCard
              key={stressCase.id}
              label={stressCase.label}
              variants={stressCase.variants}
              style={liveStyle}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
