import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";

function CustomTooltip({ active, payload }) {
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
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>{d.date}</div>
      <div style={{ color: "var(--text-secondary)" }}>Trade this candle: {d.r_result > 0 ? "+" : ""}{d.r_result}R</div>
      <div>
        Cumulative:{" "}
        <span style={{ fontWeight: 700, color: d.cumulative_r >= 0 ? "var(--success-text)" : "var(--status-critical)" }}>
          {d.cumulative_r > 0 ? "+" : ""}
          {d.cumulative_r}R
        </span>
      </div>
      {d.entry_model ? <div style={{ color: "var(--text-muted)" }}>{d.entry_model} · {d.session}</div> : null}
    </div>
  );
}

export default function EquityCurveChart({ curve }) {
  if (!curve || curve.length === 0) {
    return <div className="empty-state">No executed trades yet to chart.</div>;
  }
  const data = curve.map((d, i) => ({ ...d, idx: i + 1 }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--gridline)" vertical={false} />
        <XAxis
          dataKey="idx"
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          axisLine={{ stroke: "var(--baseline)" }}
          tickLine={false}
          label={{ value: "Trade #", position: "insideBottom", offset: -2, fill: "var(--text-muted)", fontSize: 11 }}
        />
        <YAxis
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          axisLine={{ stroke: "var(--baseline)" }}
          tickLine={false}
          width={40}
        />
        <ReferenceLine y={0} stroke="var(--baseline)" />
        <Tooltip content={<CustomTooltip />} />
        <Line
          type="monotone"
          dataKey="cumulative_r"
          stroke="var(--series-1)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
