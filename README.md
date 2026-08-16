# Trading Journal Analytics

A personal analytics app for your Notion trading journal: import your CSV export,
get deep breakdowns of what actually works in your trading, and ask an AI assistant
questions that it answers strictly from your own trade data (never from generic
market/trading knowledge).

Built for a discretionary XAUUSD day-trading journal (entry models, sessions,
confluences, emotional state, rules-followed, R-multiples, etc.), but the importer
maps columns by name, so it'll keep working as your Notion database evolves.

## Stack

- **Backend**: Python + FastAPI + SQLite (`backend/`)
- **Frontend**: React + Vite (`frontend/`)
- **AI chat**: Claude API with a read-only SQL tool over your own trades table
  (`backend/app/chat.py`) — the model can only answer using data it queries from
  your journal.

## Setup

### 1. Backend

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env   # then edit .env and add your ANTHROPIC_API_KEY (optional, for AI chat)
.venv/bin/uvicorn app.main:app --reload --port 8000
```

The backend serves on `http://localhost:8000`. SQLite data lives in `data/trades.db`
(gitignored — it's your personal trading data, not committed).

Don't have an Anthropic API key yet? Everything else (import, dashboard, breakdowns,
trades table) works without one. Get a key at https://console.anthropic.com when
you're ready for the AI chat feature, drop it into `backend/.env`, and restart the
backend.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Opens on `http://localhost:5173`. It talks to the backend at the URL in
`frontend/.env` (`VITE_API_URL`, defaults to `http://localhost:8000`).

### 3. Import your data

Open the app → **Import Data** tab → export your Notion trade journal as CSV
(Notion: `···` menu on the database → Export → Comma Separated Values, with
sub-items off) → drop the file in.

Each import **replaces** the full data set with the uploaded file — that matches
how Notion exports work (a full snapshot of the database each time), so just
re-export and re-import whenever you want the app to catch up to Notion. A sample
CSV from this project's own test data is at `data/sample_trades.csv` if you want
to see it work before plugging in your real journal.

## What it computes

- Win rate, total/avg R, max drawdown, win/loss streaks, equity curve
- Rules-followed vs. rules-broken performance comparison
- Breakdowns by entry model, timeframe, session, direction, trade quality grade,
  trending/ranging conditions, confirmation-vs-risk entries, emotional state
  (before and after), deviation from plan, HTF/MTF bias strength, day of week,
  hour of day, news proximity, and price delivery quality
- Win rate / avg R by individual entry-confluence tag (parsed from the
  multi-value confluence list on each trade)

All breakdowns exclude forward-tested trades from performance stats by default
(they didn't risk capital) but forward tests still show up in the trades table
and are queryable in AI chat.

## AI chat

The assistant is given one tool — `query_trades`, which runs a read-only `SELECT`
against your SQLite journal — and an explicit instruction to never answer from
outside trading/market knowledge. Every claim it makes should trace back to a query
it ran against your own data. See `backend/app/chat.py` for the system prompt and
schema description if you want to tune its behavior.

## Project layout

```
backend/
  app/
    database.py    # SQLite schema + connection helpers
    importer.py     # Notion CSV -> trades table (column-name-based mapping)
    analytics.py     # win rate / R / drawdown / breakdown computations
    chat.py           # Claude tool-use loop grounded in trade data
    main.py            # FastAPI routes
frontend/
  src/
    pages/            # Overview, Breakdowns, Trades, AI Chat, Import
    components/         # Charts, stat tiles
    api.js                # backend API client
data/
  sample_trades.csv   # example export, safe to delete
  trades.db            # your actual data (gitignored)
```
