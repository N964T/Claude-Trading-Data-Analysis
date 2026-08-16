import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "trades.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pair TEXT,
    trade_no INTEGER,
    date TEXT,
    direction TEXT,
    session TEXT,
    trade_type TEXT,
    entry_model TEXT,
    entry_model_timeframe TEXT,
    planned_entry REAL,
    executed_entry REAL,
    planned_sl REAL,
    executed_sl REAL,
    planned_tp REAL,
    executed_tp REAL,
    planned_rr_band TEXT,
    r_result REAL,
    running_r REAL,
    expectancy REAL,
    result TEXT,
    is_win INTEGER,
    deviation_score INTEGER,
    deviation_label TEXT,
    hit_full_tp_without_you TEXT,
    plus_s_execution TEXT,
    divergence_execution TEXT,
    double_confirmation TEXT,
    confirmation_or_risk TEXT,
    price_delivery TEXT,
    rules_followed TEXT,
    rules_followed_note TEXT,
    trade_quality_rating TEXT,
    trade_quality_grade TEXT,
    trade_of_the_day TEXT,
    htf_mtf_bias_strength TEXT,
    bias_strength_score INTEGER,
    conditions TEXT,
    target TEXT,
    stop_loss_logic TEXT,
    entry_confirmation TEXT,
    trade_duration TEXT,
    risk_management TEXT,
    time_of_trade TEXT,
    time_of_trade_hour INTEGER,
    day_of_week TEXT,
    breakeven_criteria TEXT,
    break_1_3_5m TEXT,
    break_15_30_1h TEXT,
    mtf_tier_pricing TEXT,
    htf_tier_pricing TEXT,
    news_proximity TEXT,
    emotional_state_before TEXT,
    post_trade_emotions TEXT,
    entry_confluences TEXT,
    notes TEXT,
    raw_json TEXT
);

CREATE TABLE IF NOT EXISTS trade_confluences (
    trade_id INTEGER NOT NULL,
    tag TEXT NOT NULL,
    FOREIGN KEY (trade_id) REFERENCES trades(id)
);

CREATE INDEX IF NOT EXISTS idx_trade_confluences_tag ON trade_confluences(tag);
CREATE INDEX IF NOT EXISTS idx_trades_date ON trades(date);
"""


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(SCHEMA)
        conn.commit()
    finally:
        conn.close()


def clear_trades(conn: sqlite3.Connection) -> None:
    conn.execute("DELETE FROM trade_confluences")
    conn.execute("DELETE FROM trades")
    conn.commit()
