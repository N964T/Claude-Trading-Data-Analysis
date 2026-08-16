export default function StatTile({ label, value, sub, tone }) {
  const toneColor =
    tone === "good" ? "var(--success-text)" : tone === "bad" ? "var(--status-critical)" : "var(--text-primary)";
  return (
    <div className="stat-tile">
      <div className="label">{label}</div>
      <div className="value" style={{ color: toneColor }}>
        {value}
      </div>
      {sub ? <div className="sub">{sub}</div> : null}
    </div>
  );
}
