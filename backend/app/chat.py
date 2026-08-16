"""AI chat grounded strictly in the user's own trade data.

Claude is given a single read-only SQL tool against the local trades
database and an explicit instruction to answer only from query results —
never from general trading/market knowledge. This keeps the assistant
honest: every claim it makes should be traceable to a SQL query it ran.
"""
import json
import os
import re
import sqlite3

import anthropic

MODEL = os.environ.get("CLAUDE_MODEL", "claude-sonnet-5")
MAX_TOOL_ITERATIONS = 6
MAX_ROWS_RETURNED = 300

FORBIDDEN_SQL = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|ATTACH|DETACH|PRAGMA|VACUUM|REPLACE|CREATE|TRIGGER)\b",
    re.IGNORECASE,
)

SCHEMA_DESCRIPTION = """
Table trades (one row per journal entry; trade_type is 'Live', 'Forward Test', or similar):
  id, pair, trade_no, date (ISO yyyy-mm-dd), direction ('Long'/'Short'),
  session (3SL window: 'London'/'New York'/'Asia'), trade_type,
  entry_model, entry_model_timeframe,
  planned_entry, executed_entry, planned_sl, executed_sl, planned_tp, executed_tp,
  planned_rr_band (text e.g. '2-3RR'),
  r_result (realized R multiple, e.g. 2.14 or -1.0), running_r, expectancy,
  result ('Win'/'Loss'/'Breakeven'/'Early Close Win'), is_win (1/0/NULL for breakeven),
  deviation_score (0-3, 0=perfect execution, 3=major deviation), deviation_label,
  hit_full_tp_without_you, plus_s_execution, divergence_execution, double_confirmation,
  confirmation_or_risk ('Confirmation'/'Risk'), price_delivery ('Good'/'Average'/'Poor'),
  rules_followed ('Yes'/'No'), rules_followed_note (free text),
  trade_quality_rating (full text), trade_quality_grade ('A+'/'B'/'C'),
  trade_of_the_day, htf_mtf_bias_strength (full text), bias_strength_score (1-5),
  conditions ('Trending'/'Ranging'), target, stop_loss_logic, entry_confirmation,
  trade_duration, risk_management, time_of_trade, time_of_trade_hour (0-23),
  day_of_week, breakeven_criteria, break_1_3_5m, break_15_30_1h,
  mtf_tier_pricing, htf_tier_pricing, news_proximity,
  emotional_state_before, post_trade_emotions,
  entry_confluences (raw comma-separated tag list), notes (rich free-text journal entry)

Table trade_confluences (many-to-many tags parsed from entry_confluences):
  trade_id, tag
  Join: trade_confluences.trade_id = trades.id

Only 'Live' trade_type rows should generally count toward win-rate / R performance
stats unless the user asks specifically about forward tests too.
"""

SYSTEM_PROMPT = f"""You are a trading performance analyst embedded in a day trader's personal \
journal app. You have exactly one source of truth: this user's own SQLite trade journal, \
queried through the query_trades tool.

Rules:
- Never answer from general trading/market knowledge, other traders' strategies, or \
  anything not derivable from the user's own data. If a question can't be answered from \
  the data, say so plainly instead of guessing or generalizing.
- Always query the data before making a factual claim about it. Don't estimate numbers \
  you could compute exactly.
- Prefer precise SQL aggregates (COUNT, AVG, SUM, GROUP BY) over eyeballing raw rows.
- When you find a pattern, state the sample size — small samples (e.g. n=3) deserve a caveat.
- Be direct and specific. Reference actual entry models, sessions, confluences, or emotional \
  states by name when relevant. This is a trader who wants sharp, honest feedback, not \
  generic encouragement.
- Currency/instrument: trades are primarily XAUUSD (gold) unless the data says otherwise.

Database schema:
{SCHEMA_DESCRIPTION}
"""

TOOLS = [
    {
        "name": "query_trades",
        "description": (
            "Run a read-only SQL SELECT query against the trader's journal database "
            "(SQLite dialect) and get back the resulting rows as JSON. Use this to compute "
            "any statistic, filter, or breakdown you need before answering."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "sql": {
                    "type": "string",
                    "description": "A single read-only SELECT statement.",
                }
            },
            "required": ["sql"],
        },
    }
]


def run_query_tool(conn: sqlite3.Connection, sql: str) -> str:
    stripped = sql.strip().rstrip(";")
    if not re.match(r"^\s*(SELECT|WITH)\b", stripped, re.IGNORECASE):
        return json.dumps({"error": "Only SELECT queries are allowed."})
    if FORBIDDEN_SQL.search(stripped):
        return json.dumps({"error": "Query contains a disallowed keyword."})
    try:
        cursor = conn.execute(stripped)
        rows = cursor.fetchall()
        truncated = len(rows) > MAX_ROWS_RETURNED
        rows = rows[:MAX_ROWS_RETURNED]
        result = [dict(r) for r in rows]
        return json.dumps({"rows": result, "row_count": len(result), "truncated": truncated})
    except sqlite3.Error as e:
        return json.dumps({"error": str(e)})


def chat(conn: sqlite3.Connection, message: str, history: list[dict] | None = None) -> dict:
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        return {
            "reply": (
                "AI chat isn't configured yet — no ANTHROPIC_API_KEY is set on the server. "
                "Add one to backend/.env (see README) and restart the backend to enable this."
            ),
            "tool_calls": [],
            "error": "missing_api_key",
        }

    client = anthropic.Anthropic(api_key=api_key)
    messages = list(history or [])
    messages.append({"role": "user", "content": message})

    tool_call_log = []

    for _ in range(MAX_TOOL_ITERATIONS):
        response = client.messages.create(
            model=MODEL,
            max_tokens=2000,
            system=SYSTEM_PROMPT,
            tools=TOOLS,
            messages=messages,
        )

        content_dicts = [block.model_dump() for block in response.content]

        if response.stop_reason != "tool_use":
            final_text = "".join(
                block.text for block in response.content if block.type == "text"
            )
            messages.append({"role": "assistant", "content": content_dicts})
            return {"reply": final_text, "tool_calls": tool_call_log, "messages": messages}

        messages.append({"role": "assistant", "content": content_dicts})
        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            sql = block.input.get("sql", "")
            result_json = run_query_tool(conn, sql)
            tool_call_log.append({"sql": sql, "result": result_json})
            tool_results.append({
                "type": "tool_result",
                "tool_use_id": block.id,
                "content": result_json,
            })
        messages.append({"role": "user", "content": tool_results})

    return {
        "reply": "I ran out of query attempts trying to answer that — try narrowing the question.",
        "tool_calls": tool_call_log,
        "messages": messages,
    }
