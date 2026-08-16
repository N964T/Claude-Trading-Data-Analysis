"""
Imports a Notion trade-journal CSV export into the SQLite trades table.

Designed to be resilient to how Notion exports vary run to run: columns are
matched by normalized header name (not position), so re-ordered or
occasionally renamed columns still map correctly as long as the wording is
close to what's listed in HEADER_MAP below.
"""
import io
import json
import re
import sqlite3
from datetime import date
from typing import Optional

import pandas as pd

from .database import clear_trades

GERMAN_MONTHS = {
    "januar": 1, "februar": 2, "märz": 3, "maerz": 3, "april": 4, "mai": 5,
    "juni": 6, "juli": 7, "august": 8, "september": 9, "oktober": 10,
    "november": 11, "dezember": 12,
}
ENGLISH_MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11,
    "december": 12,
}

# normalized_header -> db_column
HEADER_MAP = {
    "pair": "pair",
    "trade_no": "trade_no",
    "date": "date_raw",
    "long_or_short": "direction",
    "3sl_window": "session",
    "type_of_trade": "trade_type",
    "entry_model": "entry_model",
    "entry_model_timeframe": "entry_model_timeframe",
    "planned_entry_price": "planned_entry",
    "executed_entry_price": "executed_entry",
    "planned_sl": "planned_sl",
    "executed_sl": "executed_sl",
    "planned_take_profit": "planned_tp",
    "executed_take_profit": "executed_tp",
    "rr": "planned_rr_band",
    "r_result": "r_result_raw",
    "running_r": "running_r_raw",
    "expectancy": "expectancy_raw",
    "result": "result",
    "deviation_score": "deviation_raw",
    "did_price_hit_full_tp_without_you": "hit_full_tp_without_you",
    "s_execution": "plus_s_execution",
    "divergence_execution": "divergence_execution",
    "double_confirmation": "double_confirmation",
    "confirmation_risk": "confirmation_or_risk",
    "price_delivery": "price_delivery",
    "rules_followed_y_n": "rules_followed_combined",
    "trade_quality_rating": "trade_quality_rating_raw",
    "trade_of_the_day": "trade_of_the_day",
    "htf_mtf_bias_strength": "bias_strength_raw",
    "conditions_mtf_htf": "conditions",
    "target": "target",
    "stop_loss_logic": "stop_loss_logic",
    "entry_confirmation": "entry_confirmation",
    "trade_duration": "trade_duration",
    "risk_management": "risk_management",
    "time_of_trade": "time_of_trade",
    "breakeven_criteria": "breakeven_criteria",
    "1m_3m_5m_break": "break_1_3_5m",
    "15m_30m_1hr_break": "break_15_30_1h",
    "mtf_tier_pricing": "mtf_tier_pricing",
    "htf_tier_pricing": "htf_tier_pricing",
    "news_proximity": "news_proximity",
    "emotional_state_before_entry": "emotional_state_before",
    "post_trade_emotions": "post_trade_emotions",
    "entry_confluences": "entry_confluences",
    "teachings_learning_curve": "notes",
}

FLOAT_RE = re.compile(r"[-+]?\d*\.?\d+")
LEADING_INT_RE = re.compile(r"\d+")


def normalize_header(h: str) -> str:
    h = h.strip().lower()
    h = re.sub(r"[^a-z0-9]+", "_", h)
    return h.strip("_")


def parse_float(val) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.upper() in {"NA", "N/A", "NAN"}:
        return None
    m = FLOAT_RE.search(s)
    if not m:
        return None
    try:
        return float(m.group())
    except ValueError:
        return None


def parse_leading_int(val) -> Optional[int]:
    if val is None:
        return None
    s = str(val).strip()
    m = LEADING_INT_RE.search(s)
    if not m:
        return None
    try:
        return int(m.group())
    except ValueError:
        return None


def parse_grade(val) -> Optional[str]:
    """'A+ = perfect model full confluence' -> 'A+'"""
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.upper() == "NA":
        return None
    return s.split("=")[0].strip()


def parse_notion_date(val) -> Optional[str]:
    """'1. Juni 2026' or 'June 1, 2026' -> '2026-06-01' (ISO)."""
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.upper() == "NA":
        return None

    m = re.match(r"^(\d{1,2})\.\s*([A-Za-zäÄ]+)\s*(\d{4})$", s)
    if m:
        day, month_name, year = m.groups()
        month = GERMAN_MONTHS.get(month_name.lower())
        if month:
            try:
                return date(int(year), month, int(day)).isoformat()
            except ValueError:
                return None

    m = re.match(r"^([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4})$", s)
    if m:
        month_name, day, year = m.groups()
        month = ENGLISH_MONTHS.get(month_name.lower())
        if month:
            try:
                return date(int(year), month, int(day)).isoformat()
            except ValueError:
                return None

    try:
        return pd.to_datetime(s).date().isoformat()
    except Exception:
        return None


def parse_time_hour(val) -> Optional[int]:
    if val is None:
        return None
    s = str(val).strip()
    m = re.match(r"^(\d{1,2}):(\d{2})\s*(AM|PM)?", s, re.IGNORECASE)
    if not m:
        return None
    hour, _minute, meridiem = m.groups()
    hour = int(hour)
    if meridiem:
        meridiem = meridiem.upper()
        if meridiem == "PM" and hour != 12:
            hour += 12
        if meridiem == "AM" and hour == 12:
            hour = 0
    return hour % 24


def split_rules_followed(val) -> tuple[Optional[str], Optional[str]]:
    if val is None:
        return None, None
    s = str(val).strip()
    if not s:
        return None, None
    parts = s.split("\n", 1)
    flag = parts[0].strip()
    note = parts[1].strip() if len(parts) > 1 else None
    return flag or None, note


def is_win_from_result(result: Optional[str]) -> Optional[int]:
    if not result:
        return None
    r = result.strip().lower()
    if "win" in r:
        return 1
    if "loss" in r:
        return 0
    if "breakeven" in r:
        return None
    return None


def day_of_week_from_iso(iso_date: Optional[str]) -> Optional[str]:
    if not iso_date:
        return None
    try:
        return date.fromisoformat(iso_date).strftime("%A")
    except ValueError:
        return None


def import_csv(conn: sqlite3.Connection, csv_bytes: bytes) -> dict:
    df = pd.read_csv(io.BytesIO(csv_bytes), dtype=str, keep_default_na=False)
    df = df.dropna(how="all")

    col_lookup = {}
    for original_col in df.columns:
        key = normalize_header(original_col)
        db_field = HEADER_MAP.get(key)
        if db_field:
            col_lookup[db_field] = original_col

    def get(row, field):
        col = col_lookup.get(field)
        if col is None:
            return None
        v = row.get(col)
        if v is None:
            return None
        v = str(v).strip()
        return v if v and v.upper() != "NA" else None

    clear_trades(conn)

    inserted = 0
    skipped = 0
    warnings: list[str] = []

    for idx, row in df.iterrows():
        pair = get(row, "pair")
        if not pair:
            skipped += 1
            continue

        iso_date = parse_notion_date(get(row, "date_raw"))
        rules_flag, rules_note = split_rules_followed(get(row, "rules_followed_combined"))
        result = get(row, "result")
        confluences_raw = get(row, "entry_confluences") or ""
        tags = [t.strip() for t in confluences_raw.split(",") if t.strip()]

        record = {
            "pair": pair,
            "trade_no": parse_leading_int(get(row, "trade_no")),
            "date": iso_date,
            "direction": get(row, "direction"),
            "session": get(row, "session"),
            "trade_type": get(row, "trade_type"),
            "entry_model": get(row, "entry_model"),
            "entry_model_timeframe": get(row, "entry_model_timeframe"),
            "planned_entry": parse_float(get(row, "planned_entry")),
            "executed_entry": parse_float(get(row, "executed_entry")),
            "planned_sl": parse_float(get(row, "planned_sl")),
            "executed_sl": parse_float(get(row, "executed_sl")),
            "planned_tp": parse_float(get(row, "planned_tp")),
            "executed_tp": parse_float(get(row, "executed_tp")),
            "planned_rr_band": get(row, "planned_rr_band"),
            "r_result": parse_float(get(row, "r_result_raw")),
            "running_r": parse_float(get(row, "running_r_raw")),
            "expectancy": parse_float(get(row, "expectancy_raw")),
            "result": result,
            "is_win": is_win_from_result(result),
            "deviation_score": parse_leading_int(get(row, "deviation_raw")),
            "deviation_label": get(row, "deviation_raw"),
            "hit_full_tp_without_you": get(row, "hit_full_tp_without_you"),
            "plus_s_execution": get(row, "plus_s_execution"),
            "divergence_execution": get(row, "divergence_execution"),
            "double_confirmation": get(row, "double_confirmation"),
            "confirmation_or_risk": get(row, "confirmation_or_risk"),
            "price_delivery": get(row, "price_delivery"),
            "rules_followed": rules_flag,
            "rules_followed_note": rules_note,
            "trade_quality_rating": get(row, "trade_quality_rating_raw"),
            "trade_quality_grade": parse_grade(get(row, "trade_quality_rating_raw")),
            "trade_of_the_day": get(row, "trade_of_the_day"),
            "htf_mtf_bias_strength": get(row, "bias_strength_raw"),
            "bias_strength_score": parse_leading_int(get(row, "bias_strength_raw")),
            "conditions": get(row, "conditions"),
            "target": get(row, "target"),
            "stop_loss_logic": get(row, "stop_loss_logic"),
            "entry_confirmation": get(row, "entry_confirmation"),
            "trade_duration": get(row, "trade_duration"),
            "risk_management": get(row, "risk_management"),
            "time_of_trade": get(row, "time_of_trade"),
            "time_of_trade_hour": parse_time_hour(get(row, "time_of_trade")),
            "day_of_week": day_of_week_from_iso(iso_date),
            "breakeven_criteria": get(row, "breakeven_criteria"),
            "break_1_3_5m": get(row, "break_1_3_5m"),
            "break_15_30_1h": get(row, "break_15_30_1h"),
            "mtf_tier_pricing": get(row, "mtf_tier_pricing"),
            "htf_tier_pricing": get(row, "htf_tier_pricing"),
            "news_proximity": get(row, "news_proximity"),
            "emotional_state_before": get(row, "emotional_state_before"),
            "post_trade_emotions": get(row, "post_trade_emotions"),
            "entry_confluences": confluences_raw or None,
            "notes": get(row, "notes"),
            "raw_json": json.dumps({k: row.get(v) for k, v in col_lookup.items()}, ensure_ascii=False),
        }

        if record["date"] is None and get(row, "date_raw"):
            warnings.append(f"Row {idx + 2}: could not parse date '{get(row, 'date_raw')}'")

        columns = ", ".join(record.keys())
        placeholders = ", ".join("?" for _ in record)
        cursor = conn.execute(
            f"INSERT INTO trades ({columns}) VALUES ({placeholders})",
            list(record.values()),
        )
        trade_id = cursor.lastrowid
        for tag in tags:
            conn.execute(
                "INSERT INTO trade_confluences (trade_id, tag) VALUES (?, ?)",
                (trade_id, tag),
            )
        inserted += 1

    conn.commit()
    return {"inserted": inserted, "skipped": skipped, "warnings": warnings}
