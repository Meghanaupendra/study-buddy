"""
StudyBuddy – Your Smart Study Planner Backend
Zero-dependency Python 3 HTTP server + SQLite persistence.

Run with:
    python server.py
Then open:
    http://127.0.0.1:8000
"""

from __future__ import annotations

import json
import mimetypes
import os
import random
import sqlite3
import time
import uuid
from contextlib import contextmanager
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Iterator
from urllib.parse import parse_qs, unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "studybuddy.db"

STATIC_FILES = {
    "/": "index.html",
    "/index.html": "index.html",
    "/style.css": "style.css",
    "/script.js": "script.js",
}

QUOTES = [
    {
        "text": "Success is the sum of small efforts, repeated day in and day out.",
        "author": "Robert Collier",
    },
    {
        "text": "The secret of getting ahead is getting started.",
        "author": "Mark Twain",
    },
    {
        "text": "Education is the passport to the future, for tomorrow belongs to those who prepare for it today.",
        "author": "Malcolm X",
    },
    {
        "text": "Focus on being productive instead of busy.",
        "author": "Tim Ferriss",
    },
    {
        "text": "It does not matter how slowly you go as long as you do not stop.",
        "author": "Confucius",
    },
    {
        "text": "The expert in anything was once a beginner.",
        "author": "Helen Hayes",
    },
    {
        "text": "Discipline is choosing between what you want now and what you want most.",
        "author": "Abraham Lincoln",
    },
    {
        "text": "Live as if you were to die tomorrow. Learn as if you were to live forever.",
        "author": "Mahatma Gandhi",
    },
    {
        "text": "Small daily improvements over time lead to stunning results.",
        "author": "Robin Sharma",
    },
    {
        "text": "Believe you can and you're halfway there.",
        "author": "Theodore Roosevelt",
    },
]

SEED_TASKS = [
    {
        "id": "seed-1",
        "title": "Review Calculus Derivatives & Chain Rule",
        "subject": "Mathematics",
        "time": "09:30",
        "duration": 45,
        "priority": "high",
        "completed": 1,
    },
    {
        "id": "seed-2",
        "title": "Build Binary Search Tree Practice Problems",
        "subject": "Computer Science",
        "time": "14:00",
        "duration": 60,
        "priority": "high",
        "completed": 0,
    },
    {
        "id": "seed-3",
        "title": "Read Chapter 4: Thermodynamics & Entropy",
        "subject": "Physics",
        "time": "17:30",
        "duration": 35,
        "priority": "medium",
        "completed": 0,
    },
]


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row dictionary access and ensure it closes."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db() -> None:
    """Initialize SQLite schema and seed initial data once."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                subject TEXT NOT NULL,
                time TEXT NOT NULL,
                duration INTEGER NOT NULL,
                priority TEXT NOT NULL DEFAULT 'medium',
                completed INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )

        initialized = conn.execute(
            "SELECT value FROM meta WHERE key = 'initialized'"
        ).fetchone()
        if initialized is None:
            now_ms = int(time.time() * 1000)
            for idx, item in enumerate(SEED_TASKS):
                conn.execute(
                    """
                    INSERT INTO tasks (id, title, subject, time, duration, priority, completed, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item["id"],
                        item["title"],
                        item["subject"],
                        item["time"],
                        item["duration"],
                        item["priority"],
                        item["completed"],
                        now_ms - (len(SEED_TASKS) - idx) * 60000,
                    ),
                )
            conn.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('initialized', 'true')"
            )
            conn.execute(
                "INSERT OR IGNORE INTO meta (key, value) VALUES ('studentName', 'Scholar')"
            )
        conn.commit()


def row_to_task(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a SQLite row to a JSON-serializable task object."""
    return {
        "id": row["id"],
        "title": row["title"],
        "subject": row["subject"],
        "time": row["time"],
        "duration": row["duration"],
        "priority": row["priority"],
        "completed": bool(row["completed"]),
        "createdAt": row["created_at"],
    }


class StudyBuddyHandler(BaseHTTPRequestHandler):
    """HTTP handler serving static frontend assets and StudyBuddy REST endpoints."""

    server_version = "StudyBuddyServer/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Clean concise logging
        print(f"[{self.address_string()}] {format % args}")

    def send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self) -> dict[str, Any] | None:
        length_header = self.headers.get("Content-Length")
        if not length_header:
            return {}
        try:
            length = int(length_header)
        except ValueError:
            return None
        raw = self.rfile.read(length)
        if not raw:
            return {}
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        return data if isinstance(data, dict) else None

    def serve_static(self, filename: str) -> None:
        target = (BASE_DIR / filename).resolve()
        if target.parent != BASE_DIR or not target.is_file():
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "File not found"})
            return

        content_type, _ = mimetypes.guess_type(str(target))
        if not content_type:
            content_type = "application/octet-stream"
        data = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", f"{content_type}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path in STATIC_FILES:
            self.serve_static(STATIC_FILES[path])
            return

        if path == "/api/health":
            self.send_json(HTTPStatus.OK, {"status": "ok", "database": "sqlite"})
            return

        if path == "/api/tasks":
            with get_connection() as conn:
                rows = conn.execute(
                    "SELECT * FROM tasks ORDER BY created_at DESC"
                ).fetchall()
            self.send_json(HTTPStatus.OK, {"tasks": [row_to_task(r) for r in rows]})
            return

        if path == "/api/stats":
            with get_connection() as conn:
                rows = conn.execute("SELECT completed, duration FROM tasks").fetchall()
            total = len(rows)
            completed = sum(1 for r in rows if r["completed"])
            remaining = total - completed
            total_minutes = sum(int(r["duration"]) for r in rows)
            progress = round((completed / total) * 100) if total > 0 else 0
            self.send_json(
                HTTPStatus.OK,
                {
                    "total": total,
                    "completed": completed,
                    "remaining": remaining,
                    "totalMinutes": total_minutes,
                    "progressPercent": progress,
                },
            )
            return

        if path == "/api/profile":
            with get_connection() as conn:
                row = conn.execute(
                    "SELECT value FROM meta WHERE key = 'studentName'"
                ).fetchone()
            name = row["value"] if row else "Scholar"
            self.send_json(HTTPStatus.OK, {"studentName": name})
            return

        if path == "/api/quotes/random":
            self.send_json(HTTPStatus.OK, random.choice(QUOTES))
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/tasks":
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        data = self.read_json_body()
        if data is None:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        title = str(data.get("title", "")).strip()
        subject = str(data.get("subject", "General")).strip() or "General"
        study_time = str(data.get("time", "16:00")).strip() or "16:00"
        priority = str(data.get("priority", "medium")).strip().lower()
        if priority not in {"high", "medium", "low"}:
            priority = "medium"

        try:
            duration = int(data.get("duration", 45))
        except (TypeError, ValueError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Duration must be an integer"})
            return

        if not title:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Task title is required"})
            return
        if duration < 5 or duration > 480:
            self.send_json(
                HTTPStatus.BAD_REQUEST,
                {"error": "Duration must be between 5 and 480 minutes"},
            )
            return

        task_id = str(data.get("id") or uuid.uuid4())
        completed = 1 if bool(data.get("completed", False)) else 0
        created_at = int(data.get("createdAt") or time.time() * 1000)

        with get_connection() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO tasks (id, title, subject, time, duration, priority, completed, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (task_id, title[:120], subject[:60], study_time[:20], duration, priority, completed, created_at),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()

        self.send_json(HTTPStatus.CREATED, {"task": row_to_task(row)})

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        prefix = "/api/tasks/"
        if not parsed.path.startswith(prefix):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        task_id = unquote(parsed.path[len(prefix) :]).strip()
        if not task_id:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Task ID is required"})
            return

        data = self.read_json_body()
        if data is None:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        with get_connection() as conn:
            existing = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
            if existing is None:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Task not found"})
                return

            title = str(data.get("title", existing["title"])).strip() or existing["title"]
            subject = str(data.get("subject", existing["subject"])).strip() or existing["subject"]
            study_time = str(data.get("time", existing["time"])).strip() or existing["time"]
            priority = str(data.get("priority", existing["priority"])).strip().lower()
            if priority not in {"high", "medium", "low"}:
                priority = existing["priority"]

            if "duration" in data:
                try:
                    duration = int(data["duration"])
                except (TypeError, ValueError):
                    self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid duration"})
                    return
                if duration < 5 or duration > 480:
                    self.send_json(
                        HTTPStatus.BAD_REQUEST,
                        {"error": "Duration must be between 5 and 480 minutes"},
                    )
                    return
            else:
                duration = existing["duration"]

            if "completed" in data:
                completed = 1 if bool(data["completed"]) else 0
            else:
                completed = existing["completed"]

            conn.execute(
                """
                UPDATE tasks
                SET title = ?, subject = ?, time = ?, duration = ?, priority = ?, completed = ?
                WHERE id = ?
                """,
                (title[:120], subject[:60], study_time[:20], duration, priority, completed, task_id),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()

        self.send_json(HTTPStatus.OK, {"task": row_to_task(updated)})

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/profile":
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        data = self.read_json_body()
        if data is None:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        student_name = str(data.get("studentName", "")).strip()
        if not student_name:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "studentName is required"})
            return

        student_name = student_name[:32]
        with get_connection() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('studentName', ?)",
                (student_name,),
            )
            conn.commit()

        self.send_json(HTTPStatus.OK, {"studentName": student_name})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/tasks":
            params = parse_qs(parsed.query)
            if params.get("completed") == ["true"]:
                with get_connection() as conn:
                    cur = conn.execute("DELETE FROM tasks WHERE completed = 1")
                    conn.commit()
                self.send_json(HTTPStatus.OK, {"deletedCount": cur.rowcount})
                return
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Missing completed=true query"})
            return

        prefix = "/api/tasks/"
        if parsed.path.startswith(prefix):
            task_id = unquote(parsed.path[len(prefix) :]).strip()
            with get_connection() as conn:
                cur = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
                conn.commit()
            if cur.rowcount == 0:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Task not found"})
                return
            self.send_json(HTTPStatus.OK, {"deleted": task_id})
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})


def run_server(host: str = "127.0.0.1", port: int = 8000) -> None:
    """Start the StudyBuddy HTTP server."""
    init_db()
    server = ThreadingHTTPServer((host, port), StudyBuddyHandler)
    print(f"StudyBuddy server running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down StudyBuddy server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    server_host = os.environ.get("STUDYBUDDY_HOST", "127.0.0.1")
    server_port = int(os.environ.get("STUDYBUDDY_PORT", "8000"))
    run_server(server_host, server_port)
