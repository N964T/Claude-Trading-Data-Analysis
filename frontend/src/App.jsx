import { useEffect, useState } from "react";
import "./App.css";
import { api } from "./api";
import OverviewPage from "./pages/OverviewPage";
import BreakdownsPage from "./pages/BreakdownsPage";
import TradesPage from "./pages/TradesPage";
import ChatPage from "./pages/ChatPage";
import ImportPage from "./pages/ImportPage";
import InsightsPage from "./pages/InsightsPage";
import JournalPage from "./pages/JournalPage";

const TABS = [
  { key: "overview", label: "Overview", icon: "▤" },
  { key: "breakdowns", label: "Breakdowns", icon: "▦" },
  { key: "trades", label: "Trades", icon: "≡" },
  { key: "journal", label: "Journal Notes", icon: "✎" },
  { key: "insights", label: "AI Insights", icon: "★" },
  { key: "chat", label: "AI Chat", icon: "✧" },
  { key: "import", label: "Import Data", icon: "⬆" },
];

export default function App() {
  const [tab, setTab] = useState("overview");
  const [hasData, setHasData] = useState(null);

  function refreshHasData() {
    api
      .trades(1)
      .then((r) => setHasData(r.total > 0))
      .catch(() => setHasData(false));
  }

  useEffect(() => {
    refreshHasData();
  }, []);

  return (
    <div className="app">
      <div className="sidebar">
        <h1>
          Trade Journal
          <span>XAUUSD performance analytics</span>
        </h1>
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`nav-item ${tab === t.key ? "active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>
      <div className="main">
        <div className="page-header">
          <h2>{TABS.find((t) => t.key === tab)?.label}</h2>
          {tab === "overview" && <p>Your trading performance at a glance.</p>}
          {tab === "breakdowns" && <p>Slice performance by model, session, emotion, confluence, and more.</p>}
          {tab === "trades" && <p>Every trade in your journal, most recent first.</p>}
          {tab === "journal" && <p>Every "Teachings / Learning Curve" note you've written, searchable.</p>}
          {tab === "insights" && <p>A written report on your performance and the lessons in your own notes.</p>}
          {tab === "chat" && <p>Ask questions — answered strictly from your own trade data.</p>}
          {tab === "import" && <p>Import or re-import your Notion trade journal export.</p>}
        </div>

        {hasData === null ? (
          <div className="empty-state">Loading…</div>
        ) : (
          <>
            {tab === "overview" && <OverviewPage hasData={hasData} />}
            {tab === "breakdowns" && <BreakdownsPage hasData={hasData} />}
            {tab === "trades" && <TradesPage hasData={hasData} />}
            {tab === "journal" && <JournalPage hasData={hasData} />}
            {tab === "insights" && <InsightsPage hasData={hasData} />}
            {tab === "chat" && <ChatPage hasData={hasData} />}
            {tab === "import" && <ImportPage onImported={refreshHasData} />}
          </>
        )}
      </div>
    </div>
  );
}
