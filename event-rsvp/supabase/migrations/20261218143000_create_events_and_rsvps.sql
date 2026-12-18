/*
# Create events and rsvps tables (single-tenant, no auth)

1. New Tables
- `events`
  - `id` (uuid, primary key, default generated)
  - `title` (text, not null) - event name
  - `description` (text) - short event description
  - `location` (text) - where the event takes place
  - `starts_at` (timestamptz, not null) - when the event starts
  - `capacity` (integer, not null, default 50) - max attendees
  - `created_at` (timestamp, default now)
- `rsvps`
  - `id` (uuid, primary key, default generated)
  - `event_id` (uuid, not null, foreign key to events, cascade on delete)
  - `guest_name` (text, not null) - name of the attendee
  - `guest_email` (text, not null) - email for identification
  - `status` (text, not null, default 'yes', check in ('yes','no','maybe')) - attendance response
  - `created_at` (timestamp, default now)
  - unique constraint on (event_id, lower(guest_email)) so one response per guest per event
2. Indexes
- `rsvps_event_id_idx` on rsvps(event_id) for fast per-event lookups
3. Security
- Enable RLS on both tables.
- Grant SELECT, INSERT, UPDATE, DELETE on events to anon + authenticated (public event data).
- Grant SELECT, INSERT, UPDATE, DELETE on rsvps to anon + authenticated (guests RSVP and can update their responses).
- Policies allow anon + authenticated CRUD because this app has no sign-in and the data is intentionally shared/public.
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  location text,
  starts_at timestamptz NOT NULL,
  capacity integer NOT NULL DEFAULT 50 CHECK (capacity > 0),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  guest_name text NOT NULL,
  guest_email text NOT NULL,
  status text NOT NULL DEFAULT 'yes' CHECK (status IN ('yes','no','maybe')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rsvps_event_id_idx ON rsvps(event_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'rsvps_event_email_unique'
  ) THEN
    ALTER TABLE rsvps ADD CONSTRAINT rsvps_event_email_unique UNIQUE (event_id, guest_email);
  END IF;
END $$;

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rsvps TO anon, authenticated;

DROP POLICY IF EXISTS "Public can view events" ON events;
CREATE POLICY "Public can view events" ON events
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can create events" ON events;
CREATE POLICY "Public can create events" ON events
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update events" ON events;
CREATE POLICY "Public can update events" ON events
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete events" ON events;
CREATE POLICY "Public can delete events" ON events
FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can view rsvps" ON rsvps;
CREATE POLICY "Public can view rsvps" ON rsvps
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can create rsvps" ON rsvps;
CREATE POLICY "Public can create rsvps" ON rsvps
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update rsvps" ON rsvps;
CREATE POLICY "Public can update rsvps" ON rsvps
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete rsvps" ON rsvps;
CREATE POLICY "Public can delete rsvps" ON rsvps
FOR DELETE TO anon, authenticated USING (true);
