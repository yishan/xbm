import { useMemo, useState } from "react"
import { SubagentSplit, type MergeStatus, type SubagentLane } from "@/components/ui/subagent-split"
import { RunReceipt } from "@/components/ui/run-receipt"
import { BudgetGuard } from "@/components/ui/budget-guard"
import { Panel, Shell, ShellHeader } from "@/components/ui/surface"

const LANES: SubagentLane[] = [
  {
    id: "retrieve",
    role: "Retriever",
    task: "Collect public doc URLs and quote pages.",
    status: "done",
    step: "Returned 6 public sources.",
    progress: 1,
    tokens: 4200,
    elapsedMs: 38_000,
  },
  {
    id: "write",
    role: "Writer",
    task: "Draft a one-page changelog from the sources.",
    status: "done",
    step: "Draft ready for review.",
    progress: 1,
    tokens: 6100,
    elapsedMs: 54_000,
  },
  {
    id: "check",
    role: "Checker",
    task: "Confirm every claim has a public citation.",
    status: "needs-input",
    step: "One date still needs a source.",
    progress: 0.72,
    tokens: 2100,
    elapsedMs: 21_000,
    question: {
      text: "How should the unsourced date be handled?（示例数据）",
      options: ["Drop the date", "Mark 待补"],
    },
  },
]

const POINTS = [
  { id: "p1", text: "Six public sources were collected.", sources: ["retrieve"] },
  { id: "p2", text: "The changelog draft is ready.", sources: ["write"] },
  { id: "p3", text: "One date is still unmarked.", sources: ["check"] },
]

// 示例数据: fictional November 2026 daily spend in dollars.
const DAILY = [
  1.2, 0.8, 2.1, 1.4, 0.6, 0.4, 0.3, 1.9, 2.4, 1.1,
  0.9, 1.6, 2.8, 1.3, 0.7, 0.5, 0.4, 2.2, 1.8, 1.0,
  1.5, 2.0, 1.2, 0.8, 0.6, 0.5, 0.3, 1.7, 2.1, 1.4,
]

export function MultiAgentRun() {
  const [lanes, setLanes] = useState(LANES)
  const [mergeStatus, setMergeStatus] = useState<MergeStatus>("ready")
  const [cap, setCap] = useState(40)
  const [rule, setRule] = useState("pause")
  const [saved, setSaved] = useState("pause / $40")

  const waiting = useMemo(
    () => lanes.some((lane) => lane.status === "queued" || lane.status === "running" || lane.status === "needs-input"),
    [lanes],
  )

  return (
    <section className="space-y-3" aria-label="多 agent 一次运行">
      <Shell>
        <ShellHeader as="h2" title="多 agent 一次运行" subtitle="示例数据" />
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <SubagentSplit
            leadLabel="Lead"
            goal="Draft a public changelog from three open docs.（示例数据）"
            lanes={lanes}
            points={POINTS}
            mergeStatus={waiting ? "waiting" : mergeStatus}
            waitingText="Waiting on the checker."
            onAnswer={(laneId, option) => {
              setLanes((list) =>
                list.map((lane) =>
                  lane.id === laneId
                    ? { ...lane, status: "done", progress: 1, step: option, question: undefined }
                    : lane,
                ),
              )
              setMergeStatus("ready")
            }}
            onAccept={() => setMergeStatus("accepted")}
            onDiscard={() => setMergeStatus("waiting")}
            className="max-w-none"
          />
          <div className="grid gap-4">
            <RunReceipt
              runId="run_demo_20261130"
              agent="Changelog crew"
              task="Draft a public changelog.（示例数据）"
              date="2026-11-30 18:40"
              status="complete"
              warnings={1}
              tokensIn={9800}
              tokensOut={2600}
              cachedDiscount={0.12}
              cachedTokens={3100}
              durationMs={113_000}
              note="示例数据"
              lines={[
                { id: "search", label: "web_search", qty: 6, detail: "public docs only", cost: 0.18 },
                { id: "write", label: "draft_changelog", qty: 1, detail: "1.2k out", cost: 0.41 },
                { id: "check", label: "cite_check", qty: 3, detail: "one date unmarked", cost: 0.09 },
              ]}
            />
            <BudgetGuard
              title="Budget guard"
              subtitle="November 2026 · 示例数据"
              month="2026-11-01"
              daily={DAILY}
              cap={cap}
              onCapChange={setCap}
              maxCap={80}
              capStep={5}
              breakdown={[
                { id: "search", label: "Search", value: 8.4 },
                { id: "write", label: "Write", value: 16.2 },
                { id: "check", label: "Check", value: 6.1 },
              ]}
              rules={[
                { value: "pause", label: "Pause agents", description: "New runs wait until next month." },
                { value: "notify", label: "Notify only", description: "Runs continue; a warning is recorded." },
              ]}
              rule={rule}
              onRuleChange={setRule}
              onSave={(nextCap, nextRule) => setSaved(`${nextRule} / $${nextCap}`)}
              saveLabel="Save cap"
            />
            <Panel className="px-3 py-2 text-xs text-muted-foreground">Cap: {saved}</Panel>
          </div>
        </div>
      </Shell>
    </section>
  )
}
