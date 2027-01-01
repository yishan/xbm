import { useCallback, useMemo, useRef, useState } from "react"
import { createChartScene, defineChart, findNearestPoint } from "@tanstack/charts"
import type { ChartPoint } from "@tanstack/charts"
import { dot } from "@tanstack/charts/dot"
import { Chart } from "@tanstack/charts/react/canvas"
import { scaleLinear } from "@tanstack/charts/scales/linear"
import { gridSpatialIndex } from "@tanstack/charts/spatial/grid-index"
import { tooltip } from "@tanstack/charts/tooltip"

import { ChartCard } from "@/components/chart-card"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  DENSE_COUNTS,
  GROUP_LABEL,
  makeDenseScatter,
  type DenseCount,
  type ScatterGroup,
  type ScatterRow,
} from "@/data/dense-scatter"
import { SOURCES } from "@/data/sources"

type Lookup = "linear" | "grid"

const GROUP_ORDER: readonly ScatterGroup[] = ["A", "B", "C"]
const GROUP_FILL: Record<ScatterGroup, string> = {
  A: "var(--ts-chart-1)",
  B: "var(--ts-chart-2)",
  C: "var(--ts-chart-3)",
}

const COUNT_LABEL: Record<DenseCount, string> = {
  2000: "2k",
  10000: "10k",
  50000: "50k",
}

const TOGGLE_ITEM_CLASS = "h-11 sm:h-9 pointer-coarse:h-11 min-w-11 tabular-nums"

const PROBE_QUERIES = 2000
const PROBE_BATCH = 100
const PROBE_WARMUP = 200
const PROBE_RADIUS = 48
const PROBE_RADIUS_SQ = PROBE_RADIUS * PROBE_RADIUS
const PROBE_SIZE = { width: 960, height: 360 }
/** Golden-ratio steps: even coverage of the plot area without a random source. */
const QUERY_STEP_X = 0.6180339887498949
const QUERY_STEP_Y = 0.7548776662466927

type Query = { x: number; y: number }

type PlotBounds = { x: number; y: number; width: number; height: number }

type ProbeResult = {
  queries: number
  defaultUs: number
  scanUs: number
  gridUs: number
  buildMs: number
  mismatches: number
}

function buildQueries(plot: PlotBounds, total: number): Query[] {
  const queries: Query[] = new Array(total)
  for (let i = 0; i < total; i++) {
    queries[i] = {
      x: plot.x + (((i + 1) * QUERY_STEP_X) % 1) * plot.width,
      y: plot.y + (((i + 1) * QUERY_STEP_Y) % 1) * plot.height,
    }
  }
  return queries
}

function pointId(point: ChartPoint<ScatterRow> | null): number | undefined {
  return point?.datum?.id
}

/**
 * Plain linear scan over the point anchors: nearest by squared distance, the
 * earliest point wins a tie, null when nothing is inside the radius. This is
 * the like-for-like reference for `gridSpatialIndex`, which also ranks anchors
 * rather than painted dot shapes.
 */
function linearAnchorScan(
  points: readonly ChartPoint<ScatterRow>[],
  x: number,
  y: number,
): ChartPoint<ScatterRow> | null {
  let best: ChartPoint<ScatterRow> | null = null
  let bestDistance = Infinity
  for (const point of points) {
    const dx = point.x - x
    const dy = point.y - y
    const distance = dx * dx + dy * dy
    if (distance <= PROBE_RADIUS_SQ && distance < bestDistance) {
      bestDistance = distance
      best = point
    }
  }
  return best
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right)
  const mid = sorted.length >> 1
  if (sorted.length % 2 === 0) return (sorted[mid - 1] + sorted[mid]) / 2
  return sorted[mid]
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

export function DenseScatterChart({ className }: { className?: string }) {
  const [count, setCount] = useState<DenseCount>(10000)
  const [lookup, setLookup] = useState<Lookup>("grid")
  const [focused, setFocused] = useState<ScatterRow | null>(null)
  const [probe, setProbe] = useState<ProbeResult | null>(null)
  const [probing, setProbing] = useState(false)
  const [probeError, setProbeError] = useState<string | null>(null)

  const runRef = useRef(0)

  const rows = useMemo(() => makeDenseScatter(count), [count])

  const { buckets, latencyMax, throughputMax } = useMemo(() => {
    const buckets: Record<ScatterGroup, ScatterRow[]> = { A: [], B: [], C: [] }
    let latencyMax = 0
    let throughputMax = 0
    for (const row of rows) {
      buckets[row.group].push(row)
      if (row.latency > latencyMax) latencyMax = row.latency
      if (row.throughput > throughputMax) throughputMax = row.throughput
    }
    return { buckets, latencyMax, throughputMax }
  }, [rows])

  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: GROUP_ORDER.map((group) =>
            dot(buckets[group], {
              x: "latency",
              y: "throughput",
              r: 2,
              fill: GROUP_FILL[group],
              fillOpacity: 0.55,
            }),
          ),
          scales: {
            x: {
              scale: scaleLinear().domain([0, Math.ceil(latencyMax / 50) * 50]),
              axis: { label: "Latency (ms)" },
            },
            y: {
              scale: scaleLinear().domain([0, Math.ceil(throughputMax / 200) * 200]),
              grid: true,
              axis: { label: "Throughput (req/s)" },
            },
          },
          tooltip: {
            use: tooltip,
            format: (point) => {
              const row = point.datum as ScatterRow
              return `#${row.id} · ${GROUP_LABEL[row.group]} · ${row.latency} ms · ${row.throughput} req/s`
            },
          },
        },
        { ...(lookup === "grid" ? { spatialIndex: gridSpatialIndex } : {}) },
      ),
    [buckets, latencyMax, throughputMax, lookup],
  )

  const handleCountChange = useCallback((value: string) => {
    if (!value) return
    const next = Number(value)
    if (!(DENSE_COUNTS as readonly number[]).includes(next)) return
    runRef.current += 1
    setFocused(null)
    setProbe(null)
    setProbeError(null)
    setProbing(false)
    setCount(next as DenseCount)
  }, [])

  const handleLookupChange = useCallback((value: string) => {
    if (value === "linear" || value === "grid") setLookup(value)
  }, [])

  const handleFocusChange = useCallback((point: ChartPoint<ScatterRow> | null) => {
    setFocused(point?.datum ?? null)
  }, [])

  const runProbe = useCallback(async () => {
    if (probing) return
    const runId = runRef.current + 1
    runRef.current = runId
    setProbing(true)
    setProbe(null)
    setProbeError(null)

    try {
      const scene = createChartScene(definition, PROBE_SIZE)
      const points = scene.points
      const queries = buildQueries(scene.chart, PROBE_QUERIES)

      const buildStart = performance.now()
      const index = gridSpatialIndex(points, { scene })
      const buildMs = performance.now() - buildStart

      for (const query of queries.slice(0, PROBE_WARMUP)) {
        findNearestPoint(scene, query.x, query.y, PROBE_RADIUS, points)
        linearAnchorScan(points, query.x, query.y)
        index.findNearest(query.x, query.y, PROBE_RADIUS)
      }

      const defaultSamples: number[] = []
      const scanSamples: number[] = []
      const gridSamples: number[] = []
      let mismatches = 0

      for (let start = 0; start < queries.length; start += PROBE_BATCH) {
        const batch = queries.slice(start, start + PROBE_BATCH)

        const defaultStart = performance.now()
        for (const query of batch) {
          findNearestPoint(scene, query.x, query.y, PROBE_RADIUS, points)
        }
        defaultSamples.push(((performance.now() - defaultStart) * 1000) / batch.length)

        const scanStart = performance.now()
        for (const query of batch) {
          linearAnchorScan(points, query.x, query.y)
        }
        scanSamples.push(((performance.now() - scanStart) * 1000) / batch.length)

        const gridStart = performance.now()
        for (const query of batch) {
          index.findNearest(query.x, query.y, PROBE_RADIUS)
        }
        gridSamples.push(((performance.now() - gridStart) * 1000) / batch.length)

        for (const query of batch) {
          const scanHit = linearAnchorScan(points, query.x, query.y)
          const gridHit = index.findNearest(query.x, query.y, PROBE_RADIUS)
          if (pointId(scanHit) !== pointId(gridHit)) mismatches += 1
        }

        if (runRef.current !== runId) return
        await yieldToBrowser()
        if (runRef.current !== runId) return
      }

      setProbe({
        queries: queries.length,
        defaultUs: medianOf(defaultSamples),
        scanUs: medianOf(scanSamples),
        gridUs: medianOf(gridSamples),
        buildMs,
        mismatches,
      })
    } catch (error) {
      setProbeError(error instanceof Error ? error.message : "probe failed")
    } finally {
      if (runRef.current === runId) setProbing(false)
    }
  }, [definition, probing])

  const focusedLabel = focused
    ? `#${focused.id} · ${GROUP_LABEL[focused.group]} · ${focused.latency} ms · ${focused.throughput} req/s`
    : null
  const lookupLabel = lookup === "grid" ? "gridSpatialIndex" : "default lookup"
  const probeCount = PROBE_QUERIES.toLocaleString("en-US")

  return (
    <ChartCard
      id="dense-scatter"
      title="Dense scatter · gridSpatialIndex"
      exampleData
      source={SOURCES.example}
      className={className}
      actions={
        <>
          <div data-testid="dense-count">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={String(count)}
              onValueChange={handleCountChange}
              aria-label="Point count"
            >
              {DENSE_COUNTS.map((value) => (
                <ToggleGroupItem
                  key={value}
                  value={String(value)}
                  className={TOGGLE_ITEM_CLASS}
                >
                  {COUNT_LABEL[value]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div data-testid="dense-index">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={lookup}
              onValueChange={handleLookupChange}
              aria-label="Nearest-point lookup"
            >
              <ToggleGroupItem value="linear" className={TOGGLE_ITEM_CLASS}>
                Default lookup
              </ToggleGroupItem>
              <ToggleGroupItem value="grid" className={TOGGLE_ITEM_CLASS}>
                gridSpatialIndex
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 sm:h-9 pointer-coarse:h-11 px-4 tabular-nums"
            onClick={runProbe}
            disabled={probing}
            aria-busy={probing}
          >
            Probe {probeCount} hovers
          </Button>
        </>
      }
      footer={
        <span
          data-testid="dense-readout"
          aria-live="polite"
          className="tabular-nums block min-h-8 sm:min-h-4"
        >
          {focusedLabel === null ? null : `${focusedLabel} · `}
          {count.toLocaleString("en-US")} pts · {lookupLabel}
          {probing ? " · probing…" : null}
          {probe === null
            ? null
            : ` · default ${probe.defaultUs.toFixed(1)} µs · anchor scan ${probe.scanUs.toFixed(1)} µs · grid ${probe.gridUs.toFixed(2)} µs · build ${probe.buildMs.toFixed(2)} ms`}
          {probe === null || probe.mismatches === 0
            ? null
            : ` · ${probe.mismatches} mismatches`}
          {probeError === null ? null : ` · probe failed: ${probeError}`}
        </span>
      }
    >
      <div
        data-testid="dense-legend"
        className="mb-2 flex flex-wrap items-center gap-3 text-xs tabular-nums"
      >
        {GROUP_ORDER.map((group) => (
          <span key={group} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: GROUP_FILL[group] }}
            />
            {GROUP_LABEL[group]}
          </span>
        ))}
      </div>
      <div data-testid="chart-dense-scatter">
        <Chart
          definition={definition}
          height={360}
          ariaLabel="Fictional service latency versus throughput scatter plot"
          ariaDescription="Three colour-coded groups of fictional points. Hover or focus to read the exact latency and throughput of the nearest point."
          onFocusChange={handleFocusChange}
        />
      </div>
    </ChartCard>
  )
}
