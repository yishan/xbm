// Fictional service telemetry for the dense scatter demo. Seeded, so the same
// count always produces the same points on every run. Not real measurements.

export const DENSE_COUNTS = [2000, 10000, 50000] as const

export type DenseCount = (typeof DENSE_COUNTS)[number]

export type ScatterGroup = "A" | "B" | "C"

/** The three clusters are unlabelled blobs of fictional points; name them. */
export const GROUP_LABEL: Record<ScatterGroup, string> = {
  A: "Low latency",
  B: "Mid latency",
  C: "High latency",
}

export type ScatterRow = {
  id: number
  latency: number
  throughput: number
  group: ScatterGroup
}

const SEED = 0x9e3779b9

/** Small deterministic PRNG (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Box-Muller transform, one normal sample per call. */
function gaussian(random: () => number): number {
  const u1 = Math.max(random(), Number.EPSILON)
  const u2 = random()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

type Cluster = {
  group: ScatterGroup
  weight: number
  latency: number
  latencySd: number
  throughput: number
  throughputSd: number
}

const CLUSTERS: readonly Cluster[] = [
  { group: "A", weight: 0.45, latency: 45, latencySd: 12, throughput: 1800, throughputSd: 240 },
  { group: "B", weight: 0.35, latency: 120, latencySd: 26, throughput: 950, throughputSd: 230 },
  { group: "C", weight: 0.2, latency: 230, latencySd: 45, throughput: 380, throughputSd: 140 },
]

const LATENCY_MIN = 5
const THROUGHPUT_MIN = 20
/** Within a cluster, slower responses tend to come from busier services. */
const LATENCY_THROUGHPUT_CORRELATION = -0.6
const RESIDUAL = Math.sqrt(1 - LATENCY_THROUGHPUT_CORRELATION ** 2)

/** Three seeded clusters of fictional latency/throughput points. */
export function makeDenseScatter(count: DenseCount): ScatterRow[] {
  const random = mulberry32(SEED)
  const rows: ScatterRow[] = new Array(count)
  const totalWeight = CLUSTERS.reduce((sum, cluster) => sum + cluster.weight, 0)

  for (let i = 0; i < count; i++) {
    const pick = random() * totalWeight
    let cluster = CLUSTERS[CLUSTERS.length - 1]
    let accumulated = 0
    for (const candidate of CLUSTERS) {
      accumulated += candidate.weight
      if (pick < accumulated) {
        cluster = candidate
        break
      }
    }

    const zLatency = gaussian(random)
    const zThroughput = gaussian(random)
    const latency = cluster.latency + cluster.latencySd * zLatency
    const throughput =
      cluster.throughput +
      cluster.throughputSd * (LATENCY_THROUGHPUT_CORRELATION * zLatency + RESIDUAL * zThroughput)

    rows[i] = {
      id: i + 1,
      latency: Math.max(LATENCY_MIN, Math.round(latency)),
      throughput: Math.max(THROUGHPUT_MIN, Math.round(throughput)),
      group: cluster.group,
    }
  }

  return rows
}
