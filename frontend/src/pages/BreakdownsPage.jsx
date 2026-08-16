import { useEffect, useState } from "react";
import { api } from "../api";
import BreakdownChart from "../components/BreakdownChart";

const LABELS = {
  entry_model: "Entry model",
  entry_model_timeframe: "Entry timeframe",
  session: "Session (3SL window)",
  direction: "Long / Short",
  trade_quality_grade: "Trade quality grade",
  conditions: "Trending / Ranging",
  confirmation_or_risk: "Confirmation vs. risk entry",
  emotional_state_before: "Emotional state before entry",
  post_trade_emotions: "Post-trade emotion",
  rules_followed: "Rules followed",
  deviation_score: "Deviation score (0=perfect, 3=major)",
  bias_strength_score: "HTF/MTF bias strength (1-5)",
  day_of_week: "Day of week",
  time_of_trade_hour: "Hour of day",
  news_proximity: "News proximity",
  price_delivery: "Price delivery quality",
  trade_type: "Trade type",
};

export default function BreakdownsPage({ hasData }) {
  const [columns, setColumns] = useState([]);
  const [active, setActive] = useState("entry_model");
  const [groups, setGroups] = useState(null);
  const [confluences, setConfluences] = useState(null);
  const [showConfluences, setShowConfluences] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!hasData) return;
    api.breakdownColumns().then((r) => setColumns(r.columns));
    api.confluences(3).then((r) => setConfluences(r.confluences));
  }, [hasData]);

  useEffect(() => {
    if (!hasData || showConfluences) return;
    setGroups(null);
    api
      .breakdown(active)
      .then((r) => setGroups(r.groups))
      .catch((e) => setError(e.message));
  }, [active, hasData, showConfluences]);

  if (!hasData) {
    return (
      <div className="empty-state card">
        <h3>No trades imported yet</h3>
        <p>Head to the Import tab to upload your Notion trade journal CSV.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="tab-row">
        <button
          className={`tab-pill ${showConfluences ? "active" : ""}`}
          onClick={() => setShowConfluences(true)}
        >
          Confluence tags
        </button>
        {columns.map((c) => (
          <button
            key={c}
            className={`tab-pill ${!showConfluences && active === c ? "active" : ""}`}
            onClick={() => {
              setShowConfluences(false);
              setActive(c);
            }}
          >
            {LABELS[c] || c}
          </button>
        ))}
      </div>

      {error && <div className="empty-state">{error}</div>}

      {showConfluences ? (
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
            Win rate by entry confluence tag (min. 3 trades)
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: 12.5, marginTop: 0 }}>
            Each trade usually carries several tags at once, so this shows which confluences
            co-occur with better or worse outcomes — not a strict cause.
          </p>
          <BreakdownChart
            groups={(confluences || []).map((c) => ({ ...c, group: c.tag }))}
            defaultMetric="avg_r"
            minCount={3}
          />
        </div>
      ) : (
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{LABELS[active] || active}</div>
          <BreakdownChart groups={groups} defaultMetric="avg_r" />
        </div>
      )}
    </div>
  );
}
