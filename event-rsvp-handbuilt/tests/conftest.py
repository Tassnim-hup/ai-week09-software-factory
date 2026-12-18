import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

# Use a throwaway database for the test run, never the real rsvp.db.
os.environ["RSVP_DB_PATH"] = os.path.join(tempfile.mkdtemp(prefix="rsvp-test-"), "test.db")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import main  # noqa: E402


@pytest.fixture()
def client():
    conn = main.get_db()
    conn.execute("DELETE FROM rsvps")
    conn.execute("DELETE FROM events")
    conn.commit()
    conn.close()
    with TestClient(main.app) as c:
        yield c


VALID_EVENT = {
    "title": "Launch party",
    "description": "Demo night",
    "starts_at": "2030-05-01T18:00",
    "location": "Room 101",
    "capacity": 2,
}
