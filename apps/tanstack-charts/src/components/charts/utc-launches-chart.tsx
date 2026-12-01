import { useMemo } from "react"
import { defineChart, lineY, areaY } from "@tanstack/charts"
import { composeChartLayers } from "@tanstack/charts/layers"
import { motionLite } from "@tanstack/charts/motion/lite"
import { Chart } from "@tanstack/charts/react/core"
import { scaleLinear } from "@tanstack/charts/scales/linear"
import { scaleUtc } from "@tanstack/charts/scales/time"
import { tooltip } from "@tanstack/charts/tooltip"

import { ChartCard } from "@/components/chart-card"
import { SOURCES } from "@/data/sources"
import launches from "@/data/xbm-launches.json"

type Launch = { slug: string; title: string; built: string }
const ROWS = launches.rows as Launch[]

type DayRow = { date: Date; count: number; total: number; slugs: string }

function days(): DayRow[] {
  const first = ROWS[0].built
  const last = ROWS[ROWS.length - 1].built
  const out: DayRow[] = []
  let total = 0
  for (let d = new Date(first + "T00:00:00Z"); d.toISOString().slice(0, 10) <= last; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.toISOString().slice(0, 10)
    const items = ROWS.filter((row) => row.built === day)
    total += items.length
    out.push({
      date: new Date(day + "T00:00:00Z"),
      count: items.length,
      total,
      slugs: items.map((row) => row.slug).join(", ") || "none",
    })
  }
  return out
}

const ROWS_UTC = days()
const Y_MAX = Math.max(...ROWS_UTC.map((row) => row.total)) + 1
const RENDERER = composeChartLayers(motionLite({ duration: 280, easing: "ease-out" }))

function formatUtc(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function UtcLaunchesChart({ className }: { className?: string }) {
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          areaY(ROWS_UTC, {
            x: "date",
            y: "total",
            y1: 0,
            fill: "var(--ts-chart-1)",
            fillOpacity: 0.4,
          }),
          lineY(ROWS_UTC, {
            x: "date",
            y: "total",
            stroke: "var(--ts-chart-1)",
            strokeWidth: 2,
          }),
        ],
        scales: {
          x: {
            scale: scaleUtc().domain([ROWS_UTC[0].date, ROWS_UTC[ROWS_UTC.length - 1].date]),
            axis: {
              label: "First release date (UTC)",
              ticks: { format: formatUtc },
            },
          },
          y: {
            scale: scaleLinear().domain([0, Y_MAX]),
            grid: true,
            axis: { label: "Cumulative demos" },
          },
        },
        tooltip: {
          use: tooltip,
          showDelay: 150,
          hideDelay: 100,
          format: (point) => {
            const row = point.datum as DayRow
            return `${formatUtc(row.date)} UTC · ${row.total} demos (${row.count} new: ${row.slugs})`
          },
        },
      }),
    [],
  )

  return (
    <ChartCard
      className={className}
      title="Cumulative launches (UTC)"
      description="Same first-release dates as the brush chart, plotted on a UTC time axis. The area fades in with motionLite; the tooltip waits 150ms to appear and 100ms to hide."
      source={SOURCES.launches}
    >
      <Chart
        definition={definition}
        renderer={RENDERER}
        height={280}
        ariaLabel="Cumulative xbm demo launches on a UTC time axis"
        ariaDescription="A line and area show the running total of first-release dates in UTC. Hover waits 150 milliseconds before the tooltip appears."
      />
    </ChartCard>
  )
}
