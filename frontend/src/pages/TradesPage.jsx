import { Fragment, useEffect, useState } from "react";
import { api } from "../api";

function ResultBadge({ result }) {
  if (!result) return <span className="badge be">—</span>;
  const r = result.toLowerCase();
  if (r.includes("win")) return <span className="badge win">{result}</span>;
  if (r.includes("loss")) return <span className="badge loss">{result}</span>;
  return <span className="badge be">{result}</span>;
}

export default function TradesPage({ hasData }) {
  const [trades, setTrades] = useState(null);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    if (!hasData) return;
    api
      .trades(1000)
      .then((r) => setTrades(r.trades))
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

  if (error) return <div className="empty-state">{error}</div>;
  if (!trades) return <div className="empty-state">Loading…</div>;

  return (
    <div>
      <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
        {trades.length} rows · click a row to expand notes &amp; confluences
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Dir</th>
              <th>Session</th>
              <th>Model</th>
              <th>TF</th>
              <th>Type</th>
              <th>R</th>
              <th>Result</th>
              <th>Quality</th>
              <th>Rules</th>
              <th>Emotion</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <Fragment key={t.id}>
                <tr onClick={() => setExpanded(expanded === t.id ? null : t.id)} style={{ cursor: "pointer" }}>
                  <td className="primary">{t.trade_no ?? "—"}</td>
                  <td>{t.date ?? "—"}</td>
                  <td>{t.direction ?? "—"}</td>
                  <td>{t.session ?? "—"}</td>
                  <td>{t.entry_model ?? "—"}</td>
                  <td>{t.entry_model_timeframe ?? "—"}</td>
                  <td>{t.trade_type ?? "—"}</td>
                  <td className="tabular" style={{ color: t.r_result > 0 ? "var(--success-text)" : t.r_result < 0 ? "var(--status-critical)" : "var(--text-secondary)" }}>
                    {t.r_result == null ? "—" : `${t.r_result > 0 ? "+" : ""}${t.r_result}R`}
                  </td>
                  <td><ResultBadge result={t.result} /></td>
                  <td>{t.trade_quality_grade ?? "—"}</td>
                  <td>{t.rules_followed ?? "—"}</td>
                  <td>{t.emotional_state_before ?? "—"}</td>
                </tr>
                {expanded === t.id && (
                  <tr>
                    <td colSpan={12} style={{ whiteSpace: "normal", background: "var(--surface-2)" }}>
                      <div style={{ padding: "10px 4px", display: "grid", gap: 8, maxWidth: 900 }}>
                        {t.entry_confluences && (
                          <div>
                            <strong>Confluences: </strong>
                            <span style={{ color: "var(--text-secondary)" }}>{t.entry_confluences}</span>
                          </div>
                        )}
                        {t.rules_followed_note && (
                          <div>
                            <strong>Rules note: </strong>
                            <span style={{ color: "var(--text-secondary)" }}>{t.rules_followed_note}</span>
                          </div>
                        )}
                        {t.notes && (
                          <div>
                            <strong>Journal notes: </strong>
                            <span style={{ color: "var(--text-secondary)" }}>{t.notes}</span>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
