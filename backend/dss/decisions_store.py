"""SQLite human-in-the-loop decision store for DILG Regional TA Action Plans.

Stores regional planner Approve / Change / Skip decisions per LGU alongside an
append-only audit log (enforced by SQLite BEFORE UPDATE / BEFORE DELETE triggers).
Stores office/role names only; scrubs obvious PII such as email addresses and phone numbers.
"""

from __future__ import annotations

import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from backend.dss.rulebook import DECISION_ORDER

VALID_STATUSES = ("approve", "change", "skip")


def scrub_pii(text: str | None) -> str:
    if not text:
        return ""
    cleaned = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[redacted-email]", text)
    cleaned = re.sub(r"\+?\d[\d\s()-]{6,}\d", "[redacted-phone]", cleaned)
    return cleaned.strip()


class DecisionStore:
    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS regional_ta_decisions (
                    lgu_id TEXT PRIMARY KEY,
                    region TEXT NOT NULL,
                    status TEXT NOT NULL CHECK(status IN ('approve', 'change', 'skip')),
                    override_action TEXT,
                    rationale TEXT NOT NULL DEFAULT '',
                    reviewer_role TEXT NOT NULL DEFAULT 'DILG Regional Office (LGCDD)',
                    exec_threshold_pct REAL NOT NULL DEFAULT 50.0,
                    ga_threshold_pct REAL NOT NULL DEFAULT 95.0,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_rta_region ON regional_ta_decisions(region);

                CREATE TABLE IF NOT EXISTS regional_ta_decision_audit (
                    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    at TEXT NOT NULL,
                    lgu_id TEXT NOT NULL,
                    region TEXT NOT NULL,
                    event_type TEXT NOT NULL,
                    status TEXT,
                    override_action TEXT,
                    rationale TEXT NOT NULL DEFAULT '',
                    reviewer_role TEXT NOT NULL
                );
                CREATE TRIGGER IF NOT EXISTS trg_rta_audit_no_update
                BEFORE UPDATE ON regional_ta_decision_audit
                BEGIN
                    SELECT RAISE(ABORT, 'regional_ta_decision_audit is append-only');
                END;
                CREATE TRIGGER IF NOT EXISTS trg_rta_audit_no_delete
                BEFORE DELETE ON regional_ta_decision_audit
                BEGIN
                    SELECT RAISE(ABORT, 'regional_ta_decision_audit is append-only');
                END;
                """
            )

    @staticmethod
    def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
        return {
            "lgu_id": row["lgu_id"],
            "region": row["region"],
            "status": row["status"],
            "override_action": row["override_action"],
            "rationale": row["rationale"],
            "reviewer_role": row["reviewer_role"],
            "exec_threshold_pct": float(row["exec_threshold_pct"]),
            "ga_threshold_pct": float(row["ga_threshold_pct"]),
            "updated_at": row["updated_at"],
        }

    def get(self, lgu_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM regional_ta_decisions WHERE lgu_id = ?", (lgu_id,)
            ).fetchone()
            return self._row_to_dict(row) if row else None

    def list(self, region: str | None = None) -> list[dict[str, Any]]:
        with self._connect() as conn:
            if region:
                rows = conn.execute(
                    "SELECT * FROM regional_ta_decisions WHERE lower(region) = lower(?) ORDER BY updated_at DESC",
                    (region,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM regional_ta_decisions ORDER BY updated_at DESC"
                ).fetchall()
            return [self._row_to_dict(r) for r in rows]

    def by_lgu(self, region: str | None = None) -> dict[str, dict[str, Any]]:
        return {item["lgu_id"]: item for item in self.list(region=region)}

    def upsert(
        self,
        *,
        lgu_id: str,
        region: str,
        status: str,
        override_action: str | None = None,
        rationale: str = "",
        reviewer_role: str = "DILG Regional Office (LGCDD)",
        exec_threshold_pct: float = 50.0,
        ga_threshold_pct: float = 95.0,
    ) -> dict[str, Any]:
        if status not in VALID_STATUSES:
            raise ValueError(f"Invalid decision status: {status!r}")
        if status == "change":
            if not override_action or override_action not in DECISION_ORDER:
                raise ValueError(f"Invalid override_action for status='change': {override_action!r}")
        else:
            override_action = None

        now = datetime.now(timezone.utc).isoformat()
        clean_rationale = scrub_pii(rationale)
        clean_role = scrub_pii(reviewer_role) or "DILG Regional Office (LGCDD)"

        with self._connect() as conn:
            existing = conn.execute(
                "SELECT status FROM regional_ta_decisions WHERE lgu_id = ?", (lgu_id,)
            ).fetchone()
            event_type = "updated" if existing else "recorded"
            conn.execute(
                """
                INSERT INTO regional_ta_decisions (
                    lgu_id, region, status, override_action, rationale, reviewer_role,
                    exec_threshold_pct, ga_threshold_pct, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(lgu_id) DO UPDATE SET
                    region = excluded.region,
                    status = excluded.status,
                    override_action = excluded.override_action,
                    rationale = excluded.rationale,
                    reviewer_role = excluded.reviewer_role,
                    exec_threshold_pct = excluded.exec_threshold_pct,
                    ga_threshold_pct = excluded.ga_threshold_pct,
                    updated_at = excluded.updated_at
                """,
                (
                    lgu_id,
                    region,
                    status,
                    override_action,
                    clean_rationale,
                    clean_role,
                    float(exec_threshold_pct),
                    float(ga_threshold_pct),
                    now,
                ),
            )
            conn.execute(
                """
                INSERT INTO regional_ta_decision_audit (
                    at, lgu_id, region, event_type, status, override_action, rationale, reviewer_role
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (now, lgu_id, region, event_type, status, override_action, clean_rationale, clean_role),
            )
        out = self.get(lgu_id)
        assert out is not None
        return out

    def delete(self, lgu_id: str, reviewer_role: str = "DILG Regional Office (LGCDD)") -> bool:
        now = datetime.now(timezone.utc).isoformat()
        clean_role = scrub_pii(reviewer_role) or "DILG Regional Office (LGCDD)"
        with self._connect() as conn:
            existing = conn.execute(
                "SELECT region FROM regional_ta_decisions WHERE lgu_id = ?", (lgu_id,)
            ).fetchone()
            if not existing:
                return False
            conn.execute("DELETE FROM regional_ta_decisions WHERE lgu_id = ?", (lgu_id,))
            conn.execute(
                """
                INSERT INTO regional_ta_decision_audit (
                    at, lgu_id, region, event_type, status, override_action, rationale, reviewer_role
                ) VALUES (?, ?, ?, 'reset', NULL, NULL, '', ?)
                """,
                (now, lgu_id, existing["region"], clean_role),
            )
        return True

    def audit(self, lgu_id: str | None = None, region: str | None = None) -> list[dict[str, Any]]:
        query = "SELECT * FROM regional_ta_decision_audit"
        clauses: list[str] = []
        args: list[str] = []
        if lgu_id:
            clauses.append("lgu_id = ?")
            args.append(lgu_id)
        if region:
            clauses.append("lower(region) = lower(?)")
            args.append(region)
        if clauses:
            query += " WHERE " + " AND ".join(clauses)
        query += " ORDER BY event_id ASC"
        with self._connect() as conn:
            rows = conn.execute(query, tuple(args)).fetchall()
            return [dict(r) for r in rows]
