"""Analytics computed over the trades table. Only 'Live' and 'Risk' style
executed trades count toward win-rate/R stats by default; forward tests are
excluded from performance numbers but included in pattern-recognition
breakdowns where useful (they still carry Rules Followed / confluence data).
"""
import re
import sqlite3
from collections import Counter, defaultdict

EXECUTED_TYPES = ("Live",)

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "if", "so", "to", "of", "in", "on",
    "at", "for", "with", "about", "against", "into", "through", "during",
    "before", "after", "above", "below", "from", "up", "down", "out", "off",
    "over", "under", "again", "further", "then", "once", "here", "there",
    "when", "where", "why", "how", "all", "any", "both", "each", "few",
    "more", "most", "other", "some", "such", "no", "nor", "not", "only",
    "own", "same", "than", "too", "very", "s", "t", "can", "will", "just",
    "don", "should", "now", "is", "was", "were", "be", "been", "being",
    "have", "has", "had", "having", "do", "does", "did", "doing", "would",
    "could", "i", "me", "my", "myself", "we", "our", "ours", "you", "your",
    "it", "its", "this", "that", "these", "those", "am", "are", "as", "by",
    "which", "who", "whom", "also", "still", "even", "already", "since",
    "because", "while", "one", "two", "get", "got", "like", "much", "many",
    "trade", "trades", "price", "level", "back", "went", "come", "came",
    "day", "time", "bit", "little", "pretty", "really", "definitely", "just",
}

WORD_RE = re.compile(r"[A-Za-z']{3,}")

BREAKDOWN_COLUMNS = {
    "entry_model": "entry_model",
    "entry_model_timeframe": "entry_model_timeframe",
    "session": "session",
    "direction": "direction",
    "trade_quality_grade": "trade_quality_grade",
    "conditions": "conditions",
    "confirmation_or_risk": "confirmation_or_risk",
    "emotional_state_before": "emotional_state_before",
    "post_trade_emotions": "post_trade_emotions",
    "rules_followed": "rules_followed",
    "deviation_score": "deviation_score",
    "bias_strength_score": "bias_strength_score",
    "day_of_week": "day_of_week",
    "time_of_trade_hour": "time_of_trade_hour",
    "news_proximity": "news_proximity",
    "price_delivery": "price_delivery",
    "trade_type": "trade_type",
}


def _row_stats(rows) -> dict:
    n = len(rows)
    wins = sum(1 for r in rows if r["is_win"] == 1)
    losses = sum(1 for r in rows if r["is_win"] == 0)
    decided = wins + losses
    r_values = [r["r_result"] for r in rows if r["r_result"] is not None]
    total_r = sum(r_values) if r_values else 0.0
    avg_r = (total_r / len(r_values)) if r_values else None
    return {
        "count": n,
        "wins": wins,
        "losses": losses,
        "breakevens": n - wins - losses,
        "win_rate": round(wins / decided, 4) if decided else None,
        "total_r": round(total_r, 3),
        "avg_r": round(avg_r, 3) if avg_r is not None else None,
    }


def overview(conn: sqlite3.Connection) -> dict:
    all_rows = conn.execute("SELECT * FROM trades").fetchall()
    executed = [r for r in all_rows if r["trade_type"] in EXECUTED_TYPES]
    forward_tests = [r for r in all_rows if r["trade_type"] == "Forward Test"]

    stats = _row_stats(executed)

    rules_yes = [r for r in executed if r["rules_followed"] == "Yes"]
    rules_no = [r for r in executed if r["rules_followed"] == "No"]

    ordered = sorted(
        [r for r in executed if r["r_result"] is not None and r["date"] is not None],
        key=lambda r: (r["date"], r["trade_no"] or 0),
    )
    cum = 0.0
    running_max = 0.0
    max_drawdown = 0.0
    best_streak = worst_streak = cur_streak = 0
    last_sign = 0
    for r in ordered:
        cum += r["r_result"]
        running_max = max(running_max, cum)
        max_drawdown = min(max_drawdown, cum - running_max)
        sign = 1 if r["r_result"] > 0 else (-1 if r["r_result"] < 0 else 0)
        if sign == last_sign and sign != 0:
            cur_streak += 1
        else:
            cur_streak = 1
        last_sign = sign
        if sign > 0:
            best_streak = max(best_streak, cur_streak)
        elif sign < 0:
            worst_streak = max(worst_streak, cur_streak)

    return {
        **stats,
        "forward_test_count": len(forward_tests),
        "max_drawdown_r": round(max_drawdown, 3),
        "best_win_streak": best_streak,
        "worst_loss_streak": worst_streak,
        "rules_followed_stats": _row_stats(rules_yes),
        "rules_broken_stats": _row_stats(rules_no),
        "date_range": {
            "start": ordered[0]["date"] if ordered else None,
            "end": ordered[-1]["date"] if ordered else None,
        },
    }


def equity_curve(conn: sqlite3.Connection) -> list[dict]:
    rows = conn.execute(
        """
        SELECT trade_no, date, r_result, entry_model, session, result
        FROM trades
        WHERE trade_type IN ({})
          AND r_result IS NOT NULL
          AND date IS NOT NULL
        ORDER BY date ASC, trade_no ASC
        """.format(",".join("?" for _ in EXECUTED_TYPES)),
        EXECUTED_TYPES,
    ).fetchall()
    cum = 0.0
    curve = []
    for r in rows:
        cum += r["r_result"]
        curve.append({
            "trade_no": r["trade_no"],
            "date": r["date"],
            "r_result": r["r_result"],
            "cumulative_r": round(cum, 3),
            "entry_model": r["entry_model"],
            "session": r["session"],
            "result": r["result"],
        })
    return curve


def breakdown(conn: sqlite3.Connection, by: str) -> list[dict]:
    column = BREAKDOWN_COLUMNS.get(by)
    if not column:
        raise ValueError(f"Unsupported breakdown column: {by}")

    rows = conn.execute(
        f"""
        SELECT {column} AS grp, is_win, r_result
        FROM trades
        WHERE trade_type IN ({",".join("?" for _ in EXECUTED_TYPES)})
          AND {column} IS NOT NULL
        """,
        EXECUTED_TYPES,
    ).fetchall()

    groups: dict[str, list] = defaultdict(list)
    for r in rows:
        groups[str(r["grp"])].append(r)

    results = []
    for key, group_rows in groups.items():
        stats = _row_stats(group_rows)
        results.append({"group": key, **stats})

    results.sort(key=lambda x: x["count"], reverse=True)
    return results


def confluence_win_rates(conn: sqlite3.Connection, min_count: int = 3) -> list[dict]:
    rows = conn.execute(
        f"""
        SELECT tc.tag AS tag, t.is_win AS is_win, t.r_result AS r_result
        FROM trade_confluences tc
        JOIN trades t ON t.id = tc.trade_id
        WHERE t.trade_type IN ({",".join("?" for _ in EXECUTED_TYPES)})
        """,
        EXECUTED_TYPES,
    ).fetchall()

    groups: dict[str, list] = defaultdict(list)
    for r in rows:
        groups[r["tag"]].append(r)

    results = []
    for tag, group_rows in groups.items():
        if len(group_rows) < min_count:
            continue
        stats = _row_stats(group_rows)
        results.append({"tag": tag, **stats})

    results.sort(key=lambda x: (-x["count"]))
    return results


def rules_vs_result(conn: sqlite3.Connection) -> dict:
    rows = conn.execute(
        f"""
        SELECT rules_followed, is_win, r_result
        FROM trades
        WHERE trade_type IN ({",".join("?" for _ in EXECUTED_TYPES)})
          AND rules_followed IS NOT NULL
        """,
        EXECUTED_TYPES,
    ).fetchall()
    groups: dict[str, list] = defaultdict(list)
    for r in rows:
        groups[r["rules_followed"]].append(r)
    return {k: _row_stats(v) for k, v in groups.items()}


def notes_feed(conn: sqlite3.Connection) -> list[dict]:
    """Every 'Teachings/Learning Curve' note, most recent first, with just
    enough trade context to read it as a running journal."""
    rows = conn.execute(
        """
        SELECT id, date, trade_no, direction, session, entry_model, result,
               r_result, trade_quality_grade, emotional_state_before, notes
        FROM trades
        WHERE notes IS NOT NULL AND TRIM(notes) != ''
        ORDER BY date DESC, trade_no DESC
        """
    ).fetchall()
    return [dict(r) for r in rows]


def notes_keywords(conn: sqlite3.Connection, top_n: int = 30, min_count: int = 2) -> list[dict]:
    """Simple word-frequency pass over the notes field — no AI required, so
    this works even without an Anthropic API key configured. Meant as a quick
    'what do I keep writing about' signal, not a substitute for the AI
    Insights report's deeper reading of the same text."""
    rows = conn.execute("SELECT notes FROM trades WHERE notes IS NOT NULL").fetchall()
    counts: Counter = Counter()
    for r in rows:
        words = WORD_RE.findall(r["notes"].lower())
        counts.update(w for w in words if w not in STOPWORDS)

    return [
        {"word": word, "count": count}
        for word, count in counts.most_common(top_n)
        if count >= min_count
    ]
