import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ReferenceLine,
} from "recharts";

const METRICS = [
  { key: "avg_r", label: "Avg R", fmt: (v) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(2)}R`) },
  { key: "win_rate", label: "Win rate", fmt: (v) => (v == null ? "—" : `${(v * 100).toFixed(0)}%`) },
  { key: "total_r", label: "Total R", fmt: (v) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(2)}R`) },
  { key: "count", label: "Trade count", fmt: (v) => `${v}` },
];

function CustomTooltip({ active, payload, metric }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div
      style={{
        background: "var(--surface-1)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: "8px 12px",
        fontSize: 12.5,
        color: "var(--text-primary)",
        boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
        maxWidth: 240,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>{d.group}</div>
      <div style={{ color: "var(--text-secondary)" }}>{d.count} trades · {d.wins}W / {d.losses}L{d.breakevens ? ` / ${d.breakevens} BE` : ""}</div>
      <div>Win rate: {d.win_rate == null ? "—" : `${(d.win_rate * 100).toFixed(0)}%`}</div>
      <div>Avg R: {d.avg_r == null ? "—" : `${d.avg_r > 0 ? "+" : ""}${d.avg_r.toFixed(2)}R`}</div>
      <div>Total R: {d.total_r > 0 ? "+" : ""}{d.total_r?.toFixed(2)}R</div>
    </div>
  );
}

export default function BreakdownChart({ groups, defaultMetric = "avg_r", minCount = 1 }) {
  const [metric, setMetric] = useState(defaultMetric);
  const metricDef = METRICS.find((m) => m.key === metric);

  const data = useMemo(() => {
    return (groups || [])
      .filter((g) => g.count >= minCount)
      .slice()
      .sort((a, b) => (b[metric] ?? -999) - (a[metric] ?? -999))
      .slice(0, 12);
  }, [groups, metric]);

  if (!groups || groups.length === 0) {
    return <div className="empty-state">Not enough data yet.</div>;
  }

  const isSigned = metric === "avg_r" || metric === "total_r";
  const barHeight = Math.max(220, data.length * 34);

  return (
    <div>
      <div className="tab-row">
        {METRICS.map((m) => (
          <button
            key={m.key}
            className={`tab-pill ${metric === m.key ? "active" : ""}`}
            onClick={() => setMetric(m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={barHeight}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 36, left: 4, bottom: 4 }}
          barCategoryGap={10}
        >
          <CartesianGrid stroke="var(--gridline)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            axisLine={{ stroke: "var(--baseline)" }}
            tickLine={false}
            tickFormatter={metricDef.fmt}
          />
          <YAxis
            dataKey="group"
            type="category"
            width={170}
            tick={{ fill: "var(--text-secondary)", fontSize: 12 }}
            axisLine={{ stroke: "var(--baseline)" }}
            tickLine={false}
          />
          {isSigned && <ReferenceLine x={0} stroke="var(--baseline)" />}
          <Tooltip content={<CustomTooltip metric={metric} />} cursor={{ fill: "var(--surface-3)" }} />
          <Bar dataKey={metric} radius={[4, 4, 4, 4]} maxBarSize={22}>
            {data.map((entry, i) => {
              let color = "var(--series-1)";
              if (isSigned) {
                color = (entry[metric] ?? 0) >= 0 ? "var(--status-good)" : "var(--status-critical)";
              }
              return <Cell key={i} fill={color} />;
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
