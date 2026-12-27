import type { Ref } from "react";

const KPIS = [
  { label: "总发电量", value: "19,270", unit: "MWh" },
  { label: "储能", value: "284", unit: "MWh" },
  { label: "峰值负荷", value: "1,140", unit: "MW" },
  { label: "清洁能源占比", value: "97", unit: "%" },
];

const OUTPUT = [
  42, 39, 36, 35, 37, 44, 53, 62, 74, 86, 94, 100, 96, 89, 81, 74, 69, 76, 84, 79, 70, 60, 51, 45,
];

const SOURCES = [
  { label: "风电", value: "12.5", unit: "MW" },
  { label: "光伏", value: "24.0", unit: "MW" },
  { label: "水电", value: "18.0", unit: "MW" },
  { label: "储能站", value: "40.0", unit: "MWh" },
];

const AXIS = ["00", "06", "12", "18", "24"];

export function Dashboard({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="dashboard">
      <div className="dash-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">电网遥测</h2>
          <span className="sample-tag">示例数据</span>
        </div>

        <div className="kpi-row">
          {KPIS.map((k) => (
            <div key={k.label} className="kpi">
              <span className="kpi-label">{k.label}</span>
              <span className="kpi-value">
                {k.value}
                <span className="kpi-unit">{k.unit}</span>
              </span>
            </div>
          ))}
        </div>

        <div className="chart-block">
          <div className="flex items-baseline justify-between">
            <span className="text-[12px] text-muted">今日出力</span>
            <span className="text-[12px] tabular-nums text-muted">MW</span>
          </div>

          <div className="chart-wrap">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              role="img"
              aria-label="今日出力（示例数据）"
            >
              {OUTPUT.map((v, i) => {
                const bw = 100 / OUTPUT.length;
                const h = Math.max(2, (v / 100) * 96);
                return (
                  <rect
                    key={i}
                    x={i * bw + bw * 0.2}
                    y={100 - h}
                    width={bw * 0.6}
                    height={h}
                    fill="var(--c-chart)"
                    opacity={0.55 + (v / 100) * 0.45}
                  />
                );
              })}
            </svg>
          </div>

          <div className="chart-axis flex">
            {AXIS.map((a) => (
              <span key={a} className="tabular-nums">
                {a}
              </span>
            ))}
          </div>
        </div>

        <div className="src-row">
          {SOURCES.map((s) => (
            <div key={s.label} className="src">
              <span className="src-label">{s.label}</span>
              <span className="src-value">
                {s.value}
                <span className="src-unit">{s.unit}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
