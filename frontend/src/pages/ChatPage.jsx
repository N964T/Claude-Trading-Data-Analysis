import { useEffect, useRef, useState } from "react";
import { api } from "../api";

const SUGGESTIONS = [
  "What's my win rate when I follow my rules vs when I don't?",
  "Which entry model actually makes me money?",
  "Do my emotions before entry predict the outcome?",
  "What's different about my A+ trades vs my C-grade trades?",
  "Am I better in London or New York session?",
  "What mistakes keep showing up in my journal notes?",
];

const INSIGHTS_HINT =
  "Looking for a full written report instead of Q&A — including recurring lessons from your " +
  "Teachings notes? Try the AI Insights tab.";

export default function ChatPage({ hasData }) {
  const [messages, setMessages] = useState([]); // {role, text} for display
  const [history, setHistory] = useState([]); // raw API history for context
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [configError, setConfigError] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text) {
    const question = (text ?? input).trim();
    if (!question || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      const res = await api.chat(question, history);
      setHistory(res.messages || []);
      if (res.error === "missing_api_key") setConfigError(true);
      setMessages((m) => [...m, { role: "assistant", text: res.reply, error: !!res.error }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", text: `Something went wrong: ${e.message}`, error: true }]);
    } finally {
      setLoading(false);
    }
  }

  if (!hasData) {
    return (
      <div className="empty-state card">
        <h3>No trades imported yet</h3>
        <p>Import your journal first, then come back here to ask questions about it.</p>
      </div>
    );
  }

  return (
    <div className="chat-layout">
      <div className="chat-messages" ref={scrollRef}>
        {messages.length === 0 && (
          <div style={{ color: "var(--text-secondary)", fontSize: 13.5, padding: "20px 6px" }}>
            <p style={{ marginTop: 0 }}>
              Ask anything about your trades. The assistant only answers from your own journal
              data — it queries your database directly, it doesn't use outside trading knowledge.
            </p>
            <p style={{ marginBottom: 0 }}>{INSIGHTS_HINT}</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role} ${m.error ? "error" : ""}`}>
            {m.text}
          </div>
        ))}
        {loading && (
          <div className="chat-bubble assistant" style={{ color: "var(--text-muted)" }}>
            Querying your trade data…
          </div>
        )}
      </div>
      {messages.length === 0 && (
        <div className="suggestion-row">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="suggestion-chip" onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {configError && (
        <div style={{ padding: "0 14px 8px", fontSize: 12, color: "var(--status-critical)" }}>
          Set ANTHROPIC_API_KEY on the backend (see README) to enable AI chat.
        </div>
      )}
      <div className="chat-input-row">
        <textarea
          rows={2}
          placeholder="e.g. What separates my winning trades from my losing ones?"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button className="btn primary" onClick={() => send()} disabled={loading}>
          Send
        </button>
      </div>
    </div>
  );
}
