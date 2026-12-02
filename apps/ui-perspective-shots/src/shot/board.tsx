import type { CSSProperties } from "react";
import type { Category } from "./sample-data";
import {
  ARRIVAL_EVERY,
  CATEGORY_LABEL,
  FIRST_ARRIVAL,
  REQUESTS,
  arrivalAt,
  clock,
  lastArrived,
  requestId,
} from "./sample-data";
import { easeInOutCubic, easeOutQuint, glowAt, pulse, seg, swap } from "./engine";
import type { Swap } from "./engine";

export const BOARD_W = 1440;
export const BOARD_H = 1000;
export const BOARD_ROW_H = 64;

const TOP_BAR_H = 72;
const BODY_PAD = 32;
const PANEL_HEADER_H = 52;
const PANEL_GAP = 24;

const PANEL_1_X = BODY_PAD;
const PANEL_1_W = 640;

const PANEL_2_X = PANEL_1_X + PANEL_1_W + PANEL_GAP;
const PANEL_2_W = 340;

const PANEL_3_X = PANEL_2_X + PANEL_2_W + PANEL_GAP;
const PANEL_3_W = 348;

const PANELS_TOP = TOP_BAR_H + BODY_PAD;
const INBOX_LIST_H = BOARD_H - TOP_BAR_H - BODY_PAD * 2 - PANEL_HEADER_H;
const PANEL_BODY_H = INBOX_LIST_H;

const SHOT_SCALE = 1.5;

function boardToScene(x: number, y: number) {
  return { tx: x * SHOT_SCALE, ty: y * SHOT_SCALE };
}

export const BOARD_SHOTS: readonly { tx: number; ty: number }[] = [
  boardToScene(PANEL_1_X + PANEL_1_W * 0.6, PANELS_TOP + 220),
  boardToScene(PANEL_2_X + PANEL_2_W / 2, PANELS_TOP + 220),
  boardToScene(PANEL_3_X + 40, PANELS_TOP + 150),
];

const BASE_CATEGORY_COUNT: Record<Category, number> = {
  feature: 41,
  bug: 23,
  report: 17,
  question: 12,
};

function categoryCounts(m: number): Record<Category, number> {
  const arrived = Math.max(0, m + 1);
  const full = Math.floor(arrived / REQUESTS.length);
  const rem = arrived % REQUESTS.length;

  const counts: Record<Category, number> = {
    feature: BASE_CATEGORY_COUNT.feature + full * 6,
    bug: BASE_CATEGORY_COUNT.bug + full * 6,
    report: BASE_CATEGORY_COUNT.report + full * 6,
    question: BASE_CATEGORY_COUNT.question + full * 6,
  };

  for (let i = 0; i < rem; i++) {
    const category = REQUESTS[i].category;
    counts[category] += 1;
  }

  return counts;
}

function lerp(a: number, b: number, p: number): number {
  return a + (b - a) * p;
}

function swapStyle(s: Swap): CSSProperties {
  return {
    display: "inline-block",
    opacity: s.opacity,
    filter: s.blur ? `blur(${s.blur}px)` : undefined,
    transform: s.rise ? `translateY(${s.rise}px)` : undefined,
  };
}

function statusColorClass(status: "收集中" | "进行中" | "已发布"): string {
  if (status === "收集中") return "text-muted-foreground bg-surface-raised";
  if (status === "进行中") return "text-warn";
  return "text-brand";
}

export function Board({ t }: { t: number }) {
  const m = lastArrived(t);
  const arrivedCount = Math.max(0, m + 1);
  const newestArrival = m >= 0 ? arrivalAt(m) : Number.POSITIVE_INFINITY;
  const changeSince = m >= 0 ? t - newestArrival : 1;

  const inboxNext = 120 + arrivedCount;
  const inboxPrev = m >= 0 ? 120 + m : inboxNext;
  const inboxSwap = swap(String(inboxPrev), String(inboxNext), changeSince);

  const pendingNext = 3 + (arrivedCount % 4);
  const pendingPrev = m >= 0 ? 3 + (m % 4) : pendingNext;
  const pendingSwap = swap(String(pendingPrev), String(pendingNext), changeSince);

  const pushProgress = m >= 0 ? easeInOutCubic(seg(t, newestArrival, 0.42)) : 0;
  const wrapperTransform = `translateY(${-(1 - pushProgress) * BOARD_ROW_H}px)`;
  const rowMOpacity = m >= 0 ? easeOutQuint(seg(t, newestArrival, 0.36)) : 1;

  const counts = categoryCounts(m);
  const prevCounts = m >= 0 ? categoryCounts(m - 1) : counts;
  const maxCount = Math.max(...Object.values(counts));
  const prevMaxCount = m >= 0 ? Math.max(...Object.values(prevCounts)) : maxCount;
  const barEase = m >= 0 ? easeInOutCubic(seg(t, newestArrival, 0.42)) : 1;

  const visibleRows: number[] = [];
  if (m >= 0) {
    const start = Math.max(0, m - 13);
    for (let k = m; k >= start; k--) {
      visibleRows.push(k);
    }
  }

  const categoryOrder: Category[] = ["feature", "bug", "report", "question"];

  const cycle = Math.floor(t / 45);
  const cycleSince = t - cycle * 45;

  const cycleStart = cycle * 45;
  const firstInCycle = Math.max(
    0,
    Math.ceil((cycleStart - FIRST_ARRIVAL) / ARRIVAL_EVERY)
  );
  const receivedThisCycle = m >= firstInCycle ? m + 1 - firstInCycle : 0;

  const progressCycle = Math.floor(t / 5);
  const doneNext = 4 + (progressCycle % 9);
  const donePrev = progressCycle === 0 ? doneNext : 4 + ((progressCycle - 1) % 9);
  const doneChangeAt = progressCycle * 5;
  const doneSince = t - doneChangeAt;
  const doneSwap = swap(String(donePrev), String(doneNext), doneSince);

  const batch1Number = 14 + cycle;
  const batch2Number = 13 + cycle;
  const batch3Number = 12 + cycle;

  const batch1NumberSwap = swap(String(batch1Number - 1), String(batch1Number), cycleSince);
  const batch2NumberSwap = swap(String(batch2Number - 1), String(batch2Number), cycleSince);
  const batch3NumberSwap = swap(String(batch3Number - 1), String(batch3Number), cycleSince);

  const batch4Number = batch3Number - 1;
  const batch5Number = batch3Number - 2;

  const batch4NumberSwap = swap(String(batch4Number - 1), String(batch4Number), cycleSince);
  const batch5NumberSwap = swap(String(batch5Number - 1), String(batch5Number), cycleSince);

  return (
    <div
      className="bg-background text-foreground font-sans overflow-hidden"
      style={{ width: BOARD_W, height: BOARD_H }}
    >
      {/* Top bar */}
      <div
        className="flex h-[72px] items-center justify-between border-b border-border px-8"
        style={{ height: TOP_BAR_H }}
      >
        <div className="flex items-center gap-3">
          <h2 className="text-[22px] font-semibold">需求收件看板</h2>
          <span className="rounded-full bg-surface-raised px-2.5 py-0.5 text-xs text-muted-foreground">
            示例数据
          </span>
        </div>

        <div className="flex items-center gap-10">
          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground">今日收件</span>
            <span
              className="inline-block text-[20px] font-semibold tabular-nums"
              style={swapStyle(inboxSwap)}
            >
              {inboxSwap.text}
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground">待分类</span>
            <span
              className="inline-block text-[20px] font-semibold tabular-nums"
              style={swapStyle(pendingSwap)}
            >
              {pendingSwap.text}
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-xs text-muted-foreground">本周批次</span>
            <span className="text-[20px] font-semibold tabular-nums">3</span>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex gap-6 px-8" style={{ paddingTop: BODY_PAD, gap: PANEL_GAP }}>
        {/* Inbox panel */}
        <div
          className="bg-surface rounded-[10px]"
          style={{ width: PANEL_1_W, height: PANEL_BODY_H + PANEL_HEADER_H }}
        >
          <div
            className="flex items-center justify-between px-5"
            style={{ height: PANEL_HEADER_H }}
          >
            <span className="text-[15px] font-medium">收件</span>
            <span className="text-xs text-muted-foreground tabular-nums">{arrivedCount}</span>
          </div>

          <div className="overflow-hidden" style={{ height: INBOX_LIST_H }}>
            <div style={{ transform: wrapperTransform }}>
              {visibleRows.map((k) => {
                const request = REQUESTS[k % REQUESTS.length];
                const glow = glowAt(t - arrivalAt(k));
                const opacity = k === m ? rowMOpacity : 1;

                return (
                  <div
                    key={k}
                    className="relative flex h-16 items-center gap-3 border-b border-border px-5"
                    style={{ height: BOARD_ROW_H, opacity }}
                  >
                    <div
                      className="absolute inset-0 bg-brand"
                      style={{ opacity: Math.max(0, 0.14 * glow) }}
                    />
                    <div className="font-mono text-[13px] text-muted-foreground">
                      {requestId(k)}
                    </div>
                    <div className="min-w-0 flex-1 truncate text-[15px]">{request.title}</div>
                    <div className="rounded-md bg-surface-raised px-2 text-xs text-muted-foreground">
                      {request.source}
                    </div>
                    <div className="font-mono text-[13px] text-muted-foreground">{clock(k)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Categories panel */}
        <div
          className="bg-surface rounded-[10px]"
          style={{ width: PANEL_2_W, height: PANEL_BODY_H + PANEL_HEADER_H }}
        >
          <div
            className="flex items-center justify-between px-5"
            style={{ height: PANEL_HEADER_H }}
          >
            <span className="text-[15px] font-medium">分类</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {counts.feature + counts.bug + counts.report + counts.question}
            </span>
          </div>

          <div className="px-5">
            {categoryOrder.map((category) => {
              const count = counts[category];
              const prevCount = prevCounts[category];
              const countSwap = swap(String(prevCount), String(count), changeSince);
              const currentScale = count / maxCount;
              const prevScale = prevCount / prevMaxCount;
              const scale =
                m >= 0 ? lerp(prevScale, currentScale, barEase) : currentScale;

              const pulseValue =
                m >= 0 && REQUESTS[m % REQUESTS.length].category === category
                  ? pulse(t - newestArrival)
                  : 0;
              const rowBackground =
                pulseValue > 0
                  ? `color-mix(in oklab, var(--foreground) ${(6 * pulseValue).toFixed(2)}%, transparent)`
                  : "transparent";

              return (
                <div
                  key={category}
                  className="h-[76px] px-0.5 py-2"
                  style={{ height: 76, background: rowBackground }}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="text-[15px]">{CATEGORY_LABEL[category]}</span>
                    <span
                      className="text-[15px] tabular-nums"
                      style={swapStyle(countSwap)}
                    >
                      {countSwap.text}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-surface-raised">
                    <div
                      className="h-full origin-left bg-brand"
                      style={{ transform: `scaleX(${scale})` }}
                    />
                  </div>
                </div>
              );
            })}

            <div className="mt-4">
              <div className="mb-1 text-xs font-medium text-muted-foreground">待分类</div>
              {[1, 2, 3].map((offset) => {
                const k = m + offset;
                if (k < 0) return null;
                const request = REQUESTS[k % REQUESTS.length];
                return (
                  <div
                    key={`${k}-${offset}`}
                    className="h-10 truncate text-[14px] text-muted-foreground"
                    style={{ height: 40 }}
                  >
                    {request.title}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Batches panel */}
        <div
          className="bg-surface rounded-[10px]"
          style={{ width: PANEL_3_W, height: PANEL_BODY_H + PANEL_HEADER_H }}
        >
          <div
            className="flex items-center justify-between px-5"
            style={{ height: PANEL_HEADER_H }}
          >
            <span className="text-[15px] font-medium">批次</span>
            <span className="text-xs text-muted-foreground tabular-nums">3</span>
          </div>

          <div className="flex flex-col gap-3 p-4">
            <div className="rounded-md bg-surface-inset p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-[15px] tabular-nums"
                  style={swapStyle(batch1NumberSwap)}
                >
                  批次 {batch1NumberSwap.text}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${statusColorClass("收集中")}`}
                >
                  收集中
                </span>
              </div>
              <div className="mt-2 text-sm text-muted-foreground">
                已收 {receivedThisCycle} 条
              </div>
            </div>

            <div className="rounded-md bg-surface-inset p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-[15px] tabular-nums"
                  style={swapStyle(batch2NumberSwap)}
                >
                  批次 {batch2NumberSwap.text}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${statusColorClass("进行中")}`}
                >
                  进行中
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span
                  className="text-sm tabular-nums"
                  style={swapStyle(doneSwap)}
                >
                  {doneSwap.text}
                </span>
                <span className="text-xs text-muted-foreground">/ 12</span>
                <div className="h-1 flex-1 rounded-full bg-surface-raised">
                  <div
                    className="h-full origin-left bg-brand"
                    style={{ transform: `scaleX(${doneNext / 12})` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-md bg-surface-inset p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-[15px] tabular-nums"
                  style={swapStyle(batch3NumberSwap)}
                >
                  批次 {batch3NumberSwap.text}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${statusColorClass("已发布")}`}
                >
                  已发布
                </span>
              </div>
              <div className="mt-2 text-sm text-muted-foreground">12 / 12</div>
            </div>

            <div className="rounded-md bg-surface-inset p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-[15px] tabular-nums"
                  style={swapStyle(batch4NumberSwap)}
                >
                  批次 {batch4NumberSwap.text}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${statusColorClass("已发布")}`}
                >
                  已发布
                </span>
              </div>
              <div className="mt-2 text-sm text-muted-foreground">12 / 12</div>
            </div>

            <div className="rounded-md bg-surface-inset p-4">
              <div className="flex items-center justify-between">
                <span
                  className="text-[15px] tabular-nums"
                  style={swapStyle(batch5NumberSwap)}
                >
                  批次 {batch5NumberSwap.text}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${statusColorClass("已发布")}`}
                >
                  已发布
                </span>
              </div>
              <div className="mt-2 text-sm text-muted-foreground">12 / 12</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
