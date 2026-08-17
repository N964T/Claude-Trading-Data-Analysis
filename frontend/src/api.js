const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: options.body instanceof FormData ? {} : { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json();
}

export const api = {
  health: () => request("/api/health"),
  importCsv: (file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/api/import", { method: "POST", body: form });
  },
  trades: (limit = 500, offset = 0) => request(`/api/trades?limit=${limit}&offset=${offset}`),
  overview: () => request("/api/analytics/overview"),
  equityCurve: () => request("/api/analytics/equity-curve"),
  breakdown: (by) => request(`/api/analytics/breakdown?by=${encodeURIComponent(by)}`),
  breakdownColumns: () => request("/api/analytics/breakdown-columns"),
  confluences: (minCount = 3) => request(`/api/analytics/confluences?min_count=${minCount}`),
  rulesVsResult: () => request("/api/analytics/rules-vs-result"),
  notesFeed: () => request("/api/analytics/notes-feed"),
  notesKeywords: () => request("/api/analytics/notes-keywords"),
  chat: (message, history) =>
    request("/api/chat", { method: "POST", body: JSON.stringify({ message, history }) }),
  insightsReport: () => request("/api/insights/report", { method: "POST" }),
};
