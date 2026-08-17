import { useEffect, useMemo, useState } from "react";
import { api } from "../api";

function ResultBadge({ result }) {
  if (!result) return null;
  const r = result.toLowerCase();
  const cls = r.includes("win") ? "win" : r.includes("loss") ? "loss" : "be";
  return <span className={`badge ${cls}`}>{result}</span>;
}

export default function JournalPage({ hasData }) {
  const [notes, setNotes] = useState(null);
  const [keywords, setKeywords] = useState(null);
  const [query, setQuery] = useState("");
  const [activeKeyword, setActiveKeyword] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!hasData) return;
    Promise.all([api.notesFeed(), api.notesKeywords()])
      .then(([n, k]) => {
        setNotes(n.notes);
        setKeywords(k.keywords);
      })
      .catch((e) => setError(e.message));
  }, [hasData]);

  const filtered = useMemo(() => {
    if (!notes) return [];
    const q = query.trim().toLowerCase();
    const kw = activeKeyword?.toLowerCase();
    return notes.filter((n) => {
      const text = n.notes.toLowerCase();
      if (kw && !text.includes(kw)) return false;
      if (q && !text.includes(q)) return false;
      return true;
    });
  }, [notes, query, activeKeyword]);

  if (!hasData) {
    return (
      <div className="empty-state card">
        <h3>No trades imported yet</h3>
        <p>Import your journal first — this page reads your "Teachings / Learning Curve" notes.</p>
      </div>
    );
  }

  if (error) return <div className="empty-state">{error}</div>;
  if (!notes) return <div className="empty-state">Loading…</div>;

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Words you keep writing</div>
        <p style={{ color: "var(--text-secondary)", fontSize: 12.5, marginTop: 0, marginBottom: 10 }}>
          Simple frequency count across every note — no AI needed, so this works right now. Click a
          word to filter the notes below. For a deeper read of what these notes actually mean, see
          the AI Insights tab once you've added an API key.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {keywords.map((k) => (
            <button
              key={k.word}
              className={`tab-pill ${activeKeyword === k.word ? "active" : ""}`}
              onClick={() => setActiveKeyword(activeKeyword === k.word ? null : k.word)}
            >
              {k.word} <span style={{ opacity: 0.6 }}>· {k.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <input
          type="text"
          placeholder="Search your notes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            flex: 1,
            padding: "9px 12px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "var(--surface-1)",
            color: "var(--text-primary)",
            fontSize: 13,
          }}
        />
        {activeKeyword && (
          <button className="tab-pill active" onClick={() => setActiveKeyword(null)}>
            {activeKeyword} ✕
          </button>
        )}
        <span style={{ fontSize: 12.5, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
          {filtered.length} of {notes.length}
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {filtered.map((n) => (
          <div key={n.id} className="card">
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8, fontSize: 12.5 }}>
              <span style={{ fontWeight: 700 }}>{n.date}</span>
              {n.trade_no != null && <span style={{ color: "var(--text-muted)" }}>#{n.trade_no}</span>}
              <ResultBadge result={n.result} />
              <span style={{ color: "var(--text-secondary)" }}>{n.entry_model}</span>
              <span style={{ color: "var(--text-muted)" }}>· {n.session}</span>
              {n.emotional_state_before && (
                <span style={{ color: "var(--text-muted)" }}>· felt {n.emotional_state_before} before entry</span>
              )}
              {n.trade_quality_grade && (
                <span style={{ color: "var(--text-muted)" }}>· grade {n.trade_quality_grade}</span>
              )}
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.6, color: "var(--text-primary)" }}>{n.notes}</div>
          </div>
        ))}
        {filtered.length === 0 && <div className="empty-state">No notes match that filter.</div>}
      </div>
    </div>
  );
}
