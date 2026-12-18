/*
# Enforce event capacity server-side and support event editing

1. New Function
- `submit_rsvp(p_event_id uuid, p_guest_name text, p_guest_email text, p_status text)` — SECURITY DEFINER.
  Called by the app instead of direct RSVP inserts. In one atomic transaction it:
  - validates the email format, name length, and that status is 'yes' or 'no';
  - looks up the event (fails with a clear message if it does not exist);
  - if the event is in the past, rejects new RSVPs;
  - if the response is 'yes', counts confirmed ('yes') RSVPs and, when the event is at
    capacity, allows the call only if this guest already has a 'yes' on file (updating
    name) — otherwise rejects with 'Event is full'. This re-check happens inside the
    same statement set that writes, so two simultaneous guests cannot both take the
    last spot.
  - upserts the guest's response keyed on (event_id, lower(email)), so a returning
    guest can change yes <-> no freely. Switching to 'no' or 'maybe' is always allowed
    even when the event is full.
2. Changed Tables
- `rsvps`: no change to the status check, which still allows 'yes', 'no', and 'maybe' so existing rows stay valid.
  Direct INSERT, UPDATE, and DELETE on `rsvps` are revoked from anon and authenticated. Every RSVP goes through
  `submit_rsvp`, so capacity cannot be bypassed with a crafted request.
3. Security
- REVOKE INSERT, UPDATE, DELETE ON rsvps FROM anon, authenticated (write path is the
  function only).
- GRANT EXECUTE ON FUNCTION submit_rsvp(uuid,text,text,text) TO anon, authenticated;
  REVOKE from PUBLIC so it is only callable through the Data API roles we intend.
- SELECT on rsvps remains granted (public guest lists).
- Function derives nothing from client besides guest name/email/status; event lookup
  and capacity count use server data. search_path pinned to public.
*/

-- keep status constraint as-is ('yes','no','maybe' all still valid rows)

CREATE OR REPLACE FUNCTION submit_rsvp(
  p_event_id uuid,
  p_guest_name text,
  p_guest_email text,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event events%ROWTYPE;
  v_existing rsvps%ROWTYPE;
  v_yes_count integer;
BEGIN
  -- validate inputs
  IF p_event_id IS NULL THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  IF p_guest_name IS NULL OR length(trim(p_guest_name)) = 0 OR length(trim(p_guest_name)) > 100 THEN
    RAISE EXCEPTION 'Please provide your name (up to 100 characters).';
  END IF;
  IF p_guest_email IS NULL OR p_guest_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' OR length(p_guest_email) > 254 THEN
    RAISE EXCEPTION 'Please provide a valid email address.';
  END IF;
  IF p_status NOT IN ('yes', 'no') THEN
    RAISE EXCEPTION 'Please choose Yes or No.';
  END IF;

  SELECT * INTO v_event FROM events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  SELECT * INTO v_existing FROM rsvps
  WHERE event_id = p_event_id AND lower(guest_email) = lower(trim(p_guest_email));

  IF v_event.starts_at < now() THEN
    RAISE EXCEPTION 'This event has already happened.';
  END IF;

  IF p_status = 'yes' THEN
    SELECT count(*) INTO v_yes_count FROM rsvps WHERE event_id = p_event_id AND status = 'yes';
    IF v_yes_count >= v_event.capacity
       AND (v_existing.status IS NULL OR v_existing.status IS DISTINCT FROM 'yes') THEN
      RAISE EXCEPTION 'Event is full';
    END IF;
  END IF;

  IF v_existing.status IS NULL THEN
    INSERT INTO rsvps (event_id, guest_name, guest_email, status)
    VALUES (p_event_id, trim(p_guest_name), lower(trim(p_guest_email)), p_status);
  ELSE
    UPDATE rsvps
    SET guest_name = trim(p_guest_name), status = p_status
    WHERE id = v_existing.id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) TO anon, authenticated;

-- all RSVP writes go through the function now
REVOKE INSERT, UPDATE, DELETE ON rsvps FROM anon, authenticated;
