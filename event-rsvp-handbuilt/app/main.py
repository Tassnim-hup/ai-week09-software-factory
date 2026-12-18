import os
import re
import sqlite3
from datetime import datetime
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BASE_DIR)
DB_PATH = os.environ.get("RSVP_DB_PATH", os.path.join(PROJECT_DIR, "rsvp.db"))

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

SCHEMA = """
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    starts_at TEXT NOT NULL,
    location TEXT NOT NULL,
    capacity INTEGER NOT NULL CHECK (capacity >= 1)
);
CREATE TABLE IF NOT EXISTS rsvps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('yes', 'no')),
    UNIQUE (event_id, email)
);
"""


def get_db() -> sqlite3.Connection:
    # isolation_level=None: transactions are managed explicitly (see create_rsvp).
    conn = sqlite3.connect(DB_PATH, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    conn = get_db()
    conn.executescript(SCHEMA)
    conn.close()


def _clean_text(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("must not be blank")
    return value


class EventIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=2000)
    starts_at: str = Field(min_length=1, max_length=32)
    location: str = Field(min_length=1, max_length=200)
    capacity: int = Field(ge=1, le=100000)

    @field_validator("title", "location")
    @classmethod
    def not_blank(cls, v: str) -> str:
        return _clean_text(v)

    @field_validator("description")
    @classmethod
    def strip_description(cls, v: str) -> str:
        return v.strip()

    @field_validator("starts_at")
    @classmethod
    def valid_datetime(cls, v: str) -> str:
        try:
            parsed = datetime.fromisoformat(v.strip())
        except ValueError:
            raise ValueError("must be a valid date and time, e.g. 2030-05-01T18:00")
        return parsed.replace(microsecond=0).isoformat(timespec="minutes")


class RSVPIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=1, max_length=200)
    status: Literal["yes", "no"]

    @field_validator("name")
    @classmethod
    def not_blank(cls, v: str) -> str:
        return _clean_text(v)

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("must be a valid email address")
        return v


app = FastAPI(title="Event RSVP")
init_db()

app.mount("/static", StaticFiles(directory=os.path.join(BASE_DIR, "static")), name="static")


@app.get("/")
def index():
    return FileResponse(os.path.join(BASE_DIR, "static", "index.html"))


def _event_row(conn: sqlite3.Connection, event_id: int) -> Optional[dict]:
    row = conn.execute(
        """
        SELECT e.*,
               (SELECT COUNT(*) FROM rsvps r WHERE r.event_id = e.id AND r.status = 'yes') AS yes_count
        FROM events e WHERE e.id = ?
        """,
        (event_id,),
    ).fetchone()
    if row is None:
        return None
    data = dict(row)
    data["spots_left"] = data["capacity"] - data["yes_count"]
    return data


@app.get("/api/events")
def list_events():
    conn = get_db()
    rows = conn.execute("SELECT id FROM events ORDER BY starts_at, id").fetchall()
    events = [_event_row(conn, r["id"]) for r in rows]
    conn.close()
    return events


@app.post("/api/events", status_code=201)
def create_event(body: EventIn):
    conn = get_db()
    cur = conn.execute(
        "INSERT INTO events (title, description, starts_at, location, capacity) VALUES (?, ?, ?, ?, ?)",
        (body.title, body.description, body.starts_at, body.location, body.capacity),
    )
    event = _event_row(conn, cur.lastrowid)
    conn.close()
    return event


@app.get("/api/events/{event_id}")
def get_event(event_id: int):
    conn = get_db()
    event = _event_row(conn, event_id)
    if event is None:
        conn.close()
        raise HTTPException(404, "Event not found")
    event["rsvps"] = [
        dict(r)
        for r in conn.execute(
            "SELECT id, name, email, status FROM rsvps WHERE event_id = ? ORDER BY id", (event_id,)
        ).fetchall()
    ]
    conn.close()
    return event


@app.put("/api/events/{event_id}")
def update_event(event_id: int, body: EventIn):
    conn = get_db()
    conn.execute("BEGIN IMMEDIATE")
    try:
        current = _event_row(conn, event_id)
        if current is None:
            raise HTTPException(404, "Event not found")
        if body.capacity < current["yes_count"]:
            raise HTTPException(
                409,
                f"Capacity cannot be lower than the {current['yes_count']} current 'yes' RSVPs",
            )
        conn.execute(
            "UPDATE events SET title = ?, description = ?, starts_at = ?, location = ?, capacity = ? WHERE id = ?",
            (body.title, body.description, body.starts_at, body.location, body.capacity, event_id),
        )
        conn.execute("COMMIT")
    except Exception:
        conn.execute("ROLLBACK")
        conn.close()
        raise
    event = _event_row(conn, event_id)
    conn.close()
    return event


@app.delete("/api/events/{event_id}", status_code=204)
def delete_event(event_id: int):
    conn = get_db()
    cur = conn.execute("DELETE FROM events WHERE id = ?", (event_id,))
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(404, "Event not found")
    return Response(status_code=204)


@app.post("/api/events/{event_id}/rsvps")
def create_rsvp(event_id: int, body: RSVPIn, response: Response):
    """Create or update the RSVP for this email. Capacity is checked and written
    inside one IMMEDIATE transaction so two concurrent 'yes' requests cannot both
    take the last spot."""
    conn = get_db()
    conn.execute("BEGIN IMMEDIATE")
    try:
        event = _event_row(conn, event_id)
        if event is None:
            raise HTTPException(404, "Event not found")

        existing = conn.execute(
            "SELECT status FROM rsvps WHERE event_id = ? AND email = ?", (event_id, body.email)
        ).fetchone()
        becoming_yes = body.status == "yes" and not (existing and existing["status"] == "yes")
        if becoming_yes and event["spots_left"] <= 0:
            raise HTTPException(409, "Event full")

        conn.execute(
            """
            INSERT INTO rsvps (event_id, name, email, status) VALUES (?, ?, ?, ?)
            ON CONFLICT (event_id, email) DO UPDATE SET name = excluded.name, status = excluded.status
            """,
            (event_id, body.name, body.email, body.status),
        )
        conn.execute("COMMIT")
    except Exception:
        conn.execute("ROLLBACK")
        conn.close()
        raise
    response.status_code = 200 if existing else 201
    event = _event_row(conn, event_id)
    conn.close()
    return event
