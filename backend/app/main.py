import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

from . import analytics
from .chat import chat as run_chat
from .chat import generate_insights_report
from .database import get_connection, init_db
from .importer import import_csv

app = FastAPI(title="Trading Journal Analytics")

origins = os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/import")
async def import_trades(file: UploadFile):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Please upload a .csv file exported from Notion.")
    content = await file.read()
    conn = get_connection()
    try:
        result = import_csv(conn, content)
    finally:
        conn.close()
    return result


@app.get("/api/trades")
def list_trades(limit: int = 500, offset: int = 0):
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT * FROM trades ORDER BY date DESC, trade_no DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
        total = conn.execute("SELECT COUNT(*) AS c FROM trades").fetchone()["c"]
        return {"trades": [dict(r) for r in rows], "total": total}
    finally:
        conn.close()


@app.get("/api/analytics/overview")
def get_overview():
    conn = get_connection()
    try:
        return analytics.overview(conn)
    finally:
        conn.close()


@app.get("/api/analytics/equity-curve")
def get_equity_curve():
    conn = get_connection()
    try:
        return {"curve": analytics.equity_curve(conn)}
    finally:
        conn.close()


@app.get("/api/analytics/breakdown")
def get_breakdown(by: str):
    conn = get_connection()
    try:
        return {"by": by, "groups": analytics.breakdown(conn, by)}
    except ValueError as e:
        raise HTTPException(400, str(e))
    finally:
        conn.close()


@app.get("/api/analytics/breakdown-columns")
def get_breakdown_columns():
    return {"columns": list(analytics.BREAKDOWN_COLUMNS.keys())}


@app.get("/api/analytics/confluences")
def get_confluences(min_count: int = 3):
    conn = get_connection()
    try:
        return {"confluences": analytics.confluence_win_rates(conn, min_count)}
    finally:
        conn.close()


@app.get("/api/analytics/rules-vs-result")
def get_rules_vs_result():
    conn = get_connection()
    try:
        return analytics.rules_vs_result(conn)
    finally:
        conn.close()


@app.get("/api/analytics/notes-feed")
def get_notes_feed():
    conn = get_connection()
    try:
        return {"notes": analytics.notes_feed(conn)}
    finally:
        conn.close()


@app.get("/api/analytics/notes-keywords")
def get_notes_keywords():
    conn = get_connection()
    try:
        return {"keywords": analytics.notes_keywords(conn)}
    finally:
        conn.close()


class ChatRequest(BaseModel):
    message: str
    history: list[dict] = []


@app.post("/api/chat")
def post_chat(req: ChatRequest):
    conn = get_connection()
    try:
        return run_chat(conn, req.message, req.history)
    finally:
        conn.close()


@app.post("/api/insights/report")
def post_insights_report():
    conn = get_connection()
    try:
        return generate_insights_report(conn)
    finally:
        conn.close()
