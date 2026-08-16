import { useEffect, useState } from "react";
import { api } from "../api";
import StatTile from "../components/StatTile";
import EquityCurveChart from "../components/EquityCurveChart";
import BreakdownChart from "../components/BreakdownChart";

export default function OverviewPage({ hasData }) {
  const [overview, setOverview] = useState(null);
  const [curve, setCurve] = useState(null);
  const [entryModel, setEntryModel] = useState(null);
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!hasData) return;
    Promise.all([
      api.overview(),
      api.equityCurve(),
      api.breakdown("entry_model"),
      api.breakdown("session"),
    ])
      .then(([ov, cv, em, ss]) => {
        setOverview(ov);
        setCurve(cv.curve);
        setEntryModel(em.groups);
        setSession(ss.groups);
      })
      .catch((e) => setError(e.message));
  }, [hasData]);

  if (!hasData) {
    return (
      <div className="empty-state card">
        <h3>No trades imported yet</h3>
        <p>Head to the Import tab to upload your Notion trade journal CSV.</p>
      </div>
    );
  }

  if (error) return <div className="empty-state">Failed to load: {error}</div>;
  if (!overview) return <div className="empty-state">Loading…</div>;

  const winRatePct = overview.win_rate == null ? "—" : `${(overview.win_rate * 100).toFixed(0)}%`;
  const rulesYes = overview.rules_followed_stats;
  const rulesNo = overview.rules_broken_stats;

  return (
    <div>
      <div className="stat-grid">
        <StatTile label="Executed trades" value={overview.count} sub={`${overview.forward_test_count} forward tests excluded`} />
        <StatTile
          label="Win rate"
          value={winRatePct}
          sub={`${overview.wins}W / ${overview.losses}L / ${overview.breakevens}BE`}
        />
        <StatTile
          label="Total R"
          value={`${overview.total_r > 0 ? "+" : ""}${overview.total_r}R`}
          tone={overview.total_r >= 0 ? "good" : "bad"}
        />
        <StatTile
          label="Avg R / trade"
          value={overview.avg_r == null ? "—" : `${overview.avg_r > 0 ? "+" : ""}${overview.avg_r}R`}
          tone={overview.avg_r >= 0 ? "good" : "bad"}
        />
        <StatTile label="Max drawdown" value={`${overview.max_drawdown_r}R`} tone="bad" />
        <StatTile
          label="Streaks"
          value={`${overview.best_win_streak}W / ${overview.worst_loss_streak}L`}
          sub="best win streak / worst loss streak"
        />
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Equity curve (cumulative R)</div>
        <EquityCurveChart curve={curve} />
      </div>

      <div className="section-title">Rules followed vs. broken</div>
      <div className="grid-2">
        <div className="card">
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 6 }}>Followed rules</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "var(--success-text)" }}>
            {rulesYes.win_rate == null ? "—" : `${(rulesYes.win_rate * 100).toFixed(0)}%`} win rate
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>
            {rulesYes.count} trades · {rulesYes.avg_r > 0 ? "+" : ""}
            {rulesYes.avg_r}R avg · {rulesYes.total_r > 0 ? "+" : ""}
            {rulesYes.total_r}R total
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginBottom: 6 }}>Broke rules</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "var(--status-critical)" }}>
            {rulesNo.win_rate == null ? "—" : `${(rulesNo.win_rate * 100).toFixed(0)}%`} win rate
          </div>
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>
            {rulesNo.count} trades · {rulesNo.avg_r > 0 ? "+" : ""}
            {rulesNo.avg_r}R avg · {rulesNo.total_r > 0 ? "+" : ""}
            {rulesNo.total_r}R total
          </div>
        </div>
      </div>

      <div className="section-title">Performance by entry model</div>
      <div className="card">
        <BreakdownChart groups={entryModel} defaultMetric="avg_r" />
      </div>

      <div className="section-title">Performance by session</div>
      <div className="card">
        <BreakdownChart groups={session} defaultMetric="avg_r" />
      </div>
    </div>
  );
}
