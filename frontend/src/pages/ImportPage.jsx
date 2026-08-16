import { useRef, useState } from "react";
import { api } from "../api";

export default function ImportPage({ onImported }) {
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  async function handleFile(file) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.importCsv(file);
      setResult(res);
      onImported?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>How this works</div>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, margin: 0 }}>
          Export your Notion trading journal database as CSV (Notion: <code>···</code> menu → Export →
          Comma Separated Values, with sub-items off) and drop the file below. Importing always
          replaces the current data set with the file you upload, so re-export your full Notion
          database each time and re-import it here — that keeps this app and Notion as a single
          source of truth. Columns are matched by name, so it's fine if Notion reorders them
          between exports.
        </p>
      </div>

      <div
        className={`dropzone ${dragging ? "dragging" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        <div style={{ fontWeight: 600, marginBottom: 4 }}>{busy ? "Importing…" : "Drop your CSV here, or click to choose a file"}</div>
        <div style={{ fontSize: 12.5 }}>.csv exported from your Notion trade journal</div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          style={{ display: "none" }}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {error && (
        <div className="card" style={{ marginTop: 16, borderColor: "var(--status-critical)" }}>
          <strong style={{ color: "var(--status-critical)" }}>Import failed:</strong> {error}
        </div>
      )}

      {result && (
        <div className="card" style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Import complete</div>
          <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>
            {result.inserted} trades imported{result.skipped ? `, ${result.skipped} blank rows skipped` : ""}.
          </div>
          {result.warnings?.length > 0 && (
            <ul style={{ color: "var(--status-warning)", fontSize: 12.5, marginTop: 8 }}>
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
