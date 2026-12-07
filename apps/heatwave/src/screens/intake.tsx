import { useEffect, useRef, useState } from "react";
import type { Theme } from "../heatwave/params";
import { Heatwave } from "../heatwave/Heatwave";
import { Button, Slider } from "../ui/controls";
import {
  arrive,
  batch,
  clock,
  heatFor,
  initialBoard,
  PALETTE,
  ratePerHour,
  type Board,
} from "./intake-data";

export function Intake({ theme, reduced }: { theme: Theme; reduced: boolean }) {
  const [board, setBoard] = useState<Board>(() => initialBoard());
  const [flow, setFlow] = useState(3);
  const [running, setRunning] = useState(true);
  const [announcement, setAnnouncement] = useState("");

  const previousBatchCount = useRef(board.batches.length);

  useEffect(() => {
    if (!running || reduced) return;

    const id = window.setInterval(() => {
      if (document.hidden) return;
      setBoard((current) => arrive(current, flow));
    }, Math.round(2400 / flow));

    return () => window.clearInterval(id);
  }, [running, flow, reduced]);

  const batchCount = board.batches.length;

  useEffect(() => {
    if (batchCount > previousBatchCount.current) {
      const last = board.batches[batchCount - 1];
      if (last) {
        setAnnouncement(`批次 #${last.no} 已生成，${last.size} 件`);
      }
    }
    previousBatchCount.current = batchCount;
  }, [batchCount]);

  const rate = ratePerHour(board);
  const { heat, haze, speed } = heatFor(rate, board.pending.length);
  const lastBatch = board.batches[board.batches.length - 1];

  return (
    <div className="flex flex-col gap-3">
      <div className="relative isolate h-[72dvh] min-h-[560px] lg:h-[min(78dvh,820px)] overflow-hidden rounded-[14px] bg-stage shadow-[inset_0_0_0_1px_var(--border)]">
        <Heatwave
          className="absolute inset-0"
          colors={PALETTE[theme]}
          source="bottom"
          heat={heat}
          haze={haze}
          speed={speed}
          heatEase={1.2}
          fill={0.3}
          grain={0.2}
          pulse={batchCount}
        />

        <section
          aria-label="需求收件看板"
          className="absolute inset-x-3 top-3 md:inset-x-auto md:left-5 md:top-5 md:w-[420px] rounded-[10px] bg-background/90 p-4 shadow-[0_0_0_1px_var(--border)]"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[15px] font-semibold">需求收件看板</h2>
              <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-muted-foreground">
                示例数据
              </span>
            </div>
            <span className="font-mono text-sm text-muted-foreground tabular-nums">
              {clock(board.minute)}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-[8px] bg-surface p-2.5">
              <div className="text-xs text-muted-foreground">今日收件</div>
              <div className="mt-1 text-[22px] font-semibold tabular-nums leading-none">
                {board.received}
              </div>
            </div>
            <div className="rounded-[8px] bg-surface p-2.5">
              <div className="text-xs text-muted-foreground">待分类</div>
              <div className="mt-1 text-[22px] font-semibold tabular-nums leading-none">
                {board.pending.length}
              </div>
            </div>
            <div className="rounded-[8px] bg-surface p-2.5">
              <div className="text-xs text-muted-foreground">每小时</div>
              <div className="mt-1 text-[22px] font-semibold tabular-nums leading-none text-brand">
                {rate}
              </div>
            </div>
          </div>

          {lastBatch && (
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">最近批次</span>
              <span className="tabular-nums">
                批次 #{lastBatch.no} · {lastBatch.size} 件 · {clock(lastBatch.minute)}
              </span>
            </div>
          )}

          <ol aria-label="最新收件" className="mt-3 divide-y divide-border">
            {board.recent.map((item, index) => (
              <li key={item.id} className={`${index < 3 ? "flex" : "hidden md:flex"} items-center gap-3 py-1.5 text-sm`}>
                <span className="w-10 font-mono text-xs text-muted-foreground tabular-nums">
                  {clock(item.minute)}
                </span>
                <span className="flex-1 truncate">{item.title}</span>
                <span className="rounded-[4px] bg-surface px-1.5 py-0.5 text-xs text-muted-foreground">
                  {item.category}
                </span>
                <span className="hidden w-6 text-right text-xs text-muted-foreground sm:block">
                  {item.channel}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-56">
          <Slider
            id="flow"
            label="收件速率"
            min={1}
            max={6}
            step={1}
            value={flow}
            format={(v) => `${v}×`}
            onChange={setFlow}
          />
        </div>

        {!reduced && (
          <Button variant="default" onClick={() => setRunning((value) => !value)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              {running ? (
                <path d="M3 3h2.5v6H3zM6.5 3H9v6H6.5z" fill="currentColor" />
              ) : (
                <path d="M3 2l7 4-7 4z" fill="currentColor" />
              )}
            </svg>
            {running ? "暂停" : "继续"}
          </Button>
        )}

        <Button
          variant="brand"
          onClick={() => setBoard(batch)}
          disabled={board.pending.length === 0}
        >
          新批次
        </Button>

        <Button variant="default" onClick={() => setBoard(initialBoard())}>
          重置
        </Button>
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
