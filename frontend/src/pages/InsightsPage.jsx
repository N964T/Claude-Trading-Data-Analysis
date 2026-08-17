import { useState } from "react";
import { api } from "../api";
import LiteMarkdown from "../components/LiteMarkdown";

export default function InsightsPage({ hasData }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [configError, setConfigError] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    setConfigError(false);
    try {
      const res = await api.insightsReport();
      if (res.error === "missing_api_key") {
        setConfigError(true);
      } else {
        setReport(res.reply);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  if (!hasData) {
    return (
      <div className="empty-state card">
        <h3>No trades imported yet</h3>
        <p>Import your journal first, then generate a report here.</p>
      </div>
    );
  }

  return (
    <div>
      {!report && !loading && (
        <div className="card" style={{ textAlign: "center", padding: "48px 24px" }}>
          <h3 style={{ margin: "0 0 8px" }}>Generate your insights report</h3>
          <p style={{ color: "var(--text-secondary)", maxWidth: 520, margin: "0 auto 20px", fontSize: 13.5 }}>
            Reads your full performance stats plus every "Teachings / Learning Curve" note you've
            written, and writes a plain-language report: what's working, what isn't, and — this is
            the part worth reading closely — which lessons you keep re-learning across multiple
            trades versus which ones you've actually internalized.
          </p>
          <button className="btn primary" onClick={generate}>
            Generate report
          </button>
        </div>
      )}

      {loading && (
        <div className="card" style={{ textAlign: "center", padding: "48px 24px", color: "var(--text-secondary)" }}>
          Reading through your trades and notes — this takes a bit longer than a quick chat
          question…
        </div>
      )}

      {configError && (
        <div className="card" style={{ borderColor: "var(--status-critical)" }}>
          <strong style={{ color: "var(--status-critical)" }}>AI Insights isn't configured yet.</strong>{" "}
          Set ANTHROPIC_API_KEY on the backend (see README) and restart it to enable this.
        </div>
      )}

      {error && (
        <div className="card" style={{ borderColor: "var(--status-critical)" }}>
          <strong style={{ color: "var(--status-critical)" }}>Failed:</strong> {error}
        </div>
      )}

      {report && !loading && (
        <div>
          <div style={{ marginBottom: 14 }}>
            <button className="btn" onClick={generate}>
              Regenerate
            </button>
          </div>
          <div className="card" style={{ maxWidth: 780 }}>
            <LiteMarkdown text={report} />
          </div>
        </div>
      )}
    </div>
  );
}
