"""Persistent human-decision records for the DSS (SQLite, Python standard library only).

- A case records which intervention option a human reviewer chose for one LGU,
  its status, the office responsible, and the rule version and thresholds in force.
- Every change is written to an append-only audit log; database triggers block
  UPDATE and DELETE on the log.
- Only offices/roles are stored, never personal names. Free-text notes are scrubbed
  of e-mail addresses and phone numbers before they are saved.
"""

from __future__ import annotations

import json
import re
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

MANILA = timezone(timedelta(hours=8), "Asia/Manila")

STATUSES = ("open", "verifying", "clinic_scheduled", "resolved", "validated")

# Allowed status transitions (human workflow). "validated" means the flag was
# checked and no intervention is needed; "resolved" means an intervention finished.
TRANSITIONS: dict[str, set[str]] = {
    "open": {"verifying", "clinic_scheduled", "validated"},
    "verifying": {"clinic_scheduled", "validated", "resolved", "open"},
    "clinic_scheduled": {"resolved", "verifying"},
    "resolved": {"open"},
    "validated": {"open"},
}

_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE = re.compile(r"(?:\+?63[\s-]?|0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}\b")

SCHEMA = """
CREATE TABLE IF NOT EXISTS cases (
    case_id TEXT PRIMARY KEY,
    lgu_id TEXT NOT NULL,
    lgu_name TEXT NOT NULL,
    region TEXT NOT NULL,
    track TEXT NOT NULL,
    chosen_option TEXT NOT NULL,
    status TEXT NOT NULL,
    assigned_office TEXT NOT NULL,
    due_date TEXT,
    disposition TEXT,
    checklist_json TEXT NOT NULL DEFAULT '[]',
    notes TEXT NOT NULL DEFAULT '',
    rule_version TEXT NOT NULL,
    exec_threshold_pct REAL NOT NULL,
    ga_threshold_pct REAL NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cases_lgu ON cases(lgu_id);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE TABLE IF NOT EXISTS case_events (
    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id TEXT NOT NULL REFERENCES cases(case_id),
    at TEXT NOT NULL,
    actor_office TEXT NOT NULL,
    action TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    detail_json TEXT NOT NULL DEFAULT '{}'
);
CREATE TRIGGER IF NOT EXISTS case_events_no_update
BEFORE UPDATE ON case_events BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER IF NOT EXISTS case_events_no_delete
BEFORE DELETE ON case_events BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
"""

CASE_COLUMNS = (
    "case_id", "lgu_id", "lgu_name", "region", "track", "chosen_option", "status",
    "assigned_office", "due_date", "disposition", "checklist_json", "notes",
    "rule_version", "exec_threshold_pct", "ga_threshold_pct", "created_at", "updated_at",
)


class CaseError(ValueError):
    """Invalid case request (bad option, bad transition)."""


class CaseConflictError(CaseError):
    """An active case already exists for this LGU."""


def scrub_pii(text: str | None) -> str:
    if not text:
        return ""
    return _PHONE.sub("[REDACTED]", _EMAIL.sub("[REDACTED]", text)).strip()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class CaseStore:
    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self._lock = threading.Lock()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            conn.executescript(SCHEMA)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    @staticmethod
    def _row(row: sqlite3.Row) -> dict[str, Any]:
        d = dict(row)
        d["checklist"] = json.loads(d.pop("checklist_json") or "[]")
        return d

    def _event(
        self,
        conn: sqlite3.Connection,
        case_id: str,
        actor_office: str,
        action: str,
        from_status: str | None,
        to_status: str | None,
        detail: dict[str, Any],
    ) -> None:
        conn.execute(
            "INSERT INTO case_events (case_id, at, actor_office, action, from_status, to_status, detail_json) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (case_id, _now(), actor_office, action, from_status, to_status, json.dumps(detail, sort_keys=True)),
        )

    def create(
        self,
        *,
        triage: dict[str, Any],
        allowed_options: list[str],
        chosen_option: str,
        assigned_office: str,
        actor_office: str,
        exec_threshold_pct: float,
        ga_threshold_pct: float,
        due_date: str | None = None,
        notes: str | None = None,
    ) -> dict[str, Any]:
        if chosen_option not in allowed_options:
            raise CaseError(f"Option '{chosen_option}' is not available for track '{triage['track']}'.")
        with self._lock, self._connect() as conn:
            active = conn.execute(
                "SELECT case_id FROM cases WHERE lgu_id = ? AND status NOT IN ('resolved', 'validated')",
                (triage["lgu_id"],),
            ).fetchone()
            if active:
                raise CaseConflictError(f"LGU already has an active case: {active['case_id']}")
            now = _now()
            case_id = f"SEF-{datetime.now(MANILA):%Y%m%d}-{uuid.uuid4().hex[:6].upper()}"
            values = {
                "case_id": case_id,
                "lgu_id": triage["lgu_id"],
                "lgu_name": triage["lgu_name"],
                "region": triage["region"],
                "track": triage["track"],
                "chosen_option": chosen_option,
                "status": "open",
                "assigned_office": scrub_pii(assigned_office),
                "due_date": due_date,
                "disposition": None,
                "checklist_json": "[]",
                "notes": scrub_pii(notes),
                "rule_version": triage["rule_version"],
                "exec_threshold_pct": exec_threshold_pct,
                "ga_threshold_pct": ga_threshold_pct,
                "created_at": now,
                "updated_at": now,
            }
            conn.execute(
                f"INSERT INTO cases ({', '.join(CASE_COLUMNS)}) VALUES ({', '.join('?' for _ in CASE_COLUMNS)})",
                tuple(values[c] for c in CASE_COLUMNS),
            )
            self._event(
                conn, case_id, scrub_pii(actor_office), "created", None, "open",
                {
                    "track": triage["track"],
                    "triggers": triage["triggers"],
                    "chosen_option": chosen_option,
                    "execution_pct": triage["execution_pct"],
                    "net_unspent_php": triage["net_unspent_php"],
                },
            )
            row = conn.execute("SELECT * FROM cases WHERE case_id = ?", (case_id,)).fetchone()
            return self._row(row)

    def get(self, case_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM cases WHERE case_id = ?", (case_id,)).fetchone()
            return self._row(row) if row else None

    def list(
        self,
        *,
        status: str | None = None,
        region: str | None = None,
        lgu_id: str | None = None,
        track: str | None = None,
    ) -> list[dict[str, Any]]:
        clauses, params = [], []
        for col, val in (("status", status), ("region", region), ("lgu_id", lgu_id), ("track", track)):
            if val:
                clauses.append(f"{col} = ?")
                params.append(val)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._connect() as conn:
            rows = conn.execute(f"SELECT * FROM cases {where} ORDER BY updated_at DESC, case_id", params).fetchall()
            return [self._row(r) for r in rows]

    def update(
        self,
        case_id: str,
        *,
        actor_office: str,
        allowed_options: list[str],
        status: str | None = None,
        chosen_option: str | None = None,
        assigned_office: str | None = None,
        due_date: str | None = None,
        disposition: str | None = None,
        checklist: list[str] | None = None,
        notes: str | None = None,
    ) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM cases WHERE case_id = ?", (case_id,)).fetchone()
            if row is None:
                return None
            current = self._row(row)
            changes: dict[str, Any] = {}
            if status is not None and status != current["status"]:
                if status not in STATUSES:
                    raise CaseError(f"Unknown status '{status}'.")
                if status not in TRANSITIONS[current["status"]]:
                    raise CaseError(f"Cannot move a case from '{current['status']}' to '{status}'.")
                changes["status"] = status
            if chosen_option is not None and chosen_option != current["chosen_option"]:
                if chosen_option not in allowed_options:
                    raise CaseError(f"Option '{chosen_option}' is not available for track '{current['track']}'.")
                changes["chosen_option"] = chosen_option
            if assigned_office is not None:
                changes["assigned_office"] = scrub_pii(assigned_office)
            if due_date is not None:
                changes["due_date"] = due_date
            if disposition is not None:
                changes["disposition"] = scrub_pii(disposition)
            if checklist is not None:
                changes["checklist_json"] = json.dumps([scrub_pii(c) for c in checklist])
            if notes is not None:
                changes["notes"] = scrub_pii(notes)
            if not changes:
                return current
            changes["updated_at"] = _now()
            sets = ", ".join(f"{k} = ?" for k in changes)
            conn.execute(f"UPDATE cases SET {sets} WHERE case_id = ?", (*changes.values(), case_id))
            detail = {k: v for k, v in changes.items() if k not in ("updated_at", "status")}
            if "checklist_json" in detail:
                detail["checklist"] = json.loads(detail.pop("checklist_json"))
            self._event(
                conn, case_id, scrub_pii(actor_office),
                "status_changed" if "status" in changes else "updated",
                current["status"], changes.get("status", current["status"]), detail,
            )
            return self._row(conn.execute("SELECT * FROM cases WHERE case_id = ?", (case_id,)).fetchone())

    def audit(self, case_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM case_events WHERE case_id = ? ORDER BY event_id", (case_id,)
            ).fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["detail"] = json.loads(d.pop("detail_json") or "{}")
                out.append(d)
            return out
